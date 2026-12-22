-- Goal contributions are first-class account debits, not expenses or manual adjustments.
alter table public.goal_contributions
  add column if not exists couple_id uuid references public.couples(id) on delete cascade,
  add column if not exists account_id uuid references public.bank_accounts(id) on delete restrict;

update public.goal_contributions gc
set couple_id = g.couple_id
from public.goals g
where g.id = gc.goal_id
  and gc.couple_id is null;

alter table public.goal_contributions
  alter column couple_id set not null;

create index if not exists goal_contributions_account_date_idx
  on public.goal_contributions (couple_id, account_id, contribution_date desc)
  where account_id is not null;

-- Replace the legacy RPC that increased goal progress without debiting an account.
drop function if exists public.contribute_to_goal(uuid, bigint, text, date);

create or replace function public.create_goal_with_initial_contribution(
  p_name text,
  p_target_cents bigint,
  p_current_cents bigint,
  p_icon text,
  p_scope text,
  p_target_date date,
  p_account_id uuid default null
)
returns public.goals
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_couple_id uuid;
  v_account public.bank_accounts%rowtype;
  v_snapshot_end date;
  v_snapshot_created_at timestamptz;
  v_snapshot_balance bigint;
  v_balance bigint;
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_goal public.goals%rowtype;
begin
  if v_user_id is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;

  v_couple_id := public.my_couple_id();
  if v_couple_id is null or not exists (
    select 1 from public.couple_members
    where couple_id = v_couple_id and user_id = v_user_id
  ) then
    raise exception 'Você não faz parte deste casal' using errcode = '42501';
  end if;

  if p_name is null or char_length(trim(p_name)) not between 1 and 80
     or p_target_cents is null or p_target_cents <= 0
     or p_current_cents is null or p_current_cents < 0
     or p_current_cents > p_target_cents
     or p_scope is null or p_scope not in ('couple', 'individual')
     or (p_scope = 'couple' and not exists (
       select 1 from public.couple_members cm
       where cm.couple_id = v_couple_id and cm.user_id <> v_user_id
     )) then
    raise exception 'Dados do objetivo inválidos' using errcode = '22023';
  end if;

  if p_current_cents > 0 then
    if p_account_id is null then
      raise exception 'Selecione a conta de origem do aporte inicial' using errcode = '22023';
    end if;

    select * into v_account
    from public.bank_accounts
    where id = p_account_id
      and couple_id = v_couple_id
      and archived_at is null
    for update;

    if not found then
      raise exception 'Conta de origem indisponível' using errcode = '22023';
    end if;

    select s.period_end, s.created_at, s.closing_balance_cents
    into v_snapshot_end, v_snapshot_created_at, v_snapshot_balance
    from public.bank_statement_imports s
    where s.account_id = v_account.id and s.couple_id = v_couple_id
    order by s.period_end desc, s.created_at desc
    limit 1;

    select
      coalesce(v_snapshot_balance, v_account.initial_cents)
      + coalesce((select sum(a.delta_cents)
                  from public.account_adjustments a
                  where a.account_id = v_account.id and a.couple_id = v_couple_id
                    and (v_snapshot_end is null or a.created_at > (
                      select s.created_at from public.bank_statement_imports s
                      where s.account_id = v_account.id and s.couple_id = v_couple_id
                        and s.period_end = v_snapshot_end
                      order by s.created_at desc limit 1
                    ))), 0)
      + coalesce((select sum(case when t.type = 'income' then t.amount_cents else -t.amount_cents end)
                  from public.transactions t
                  where t.account_id = v_account.id and t.couple_id = v_couple_id
                    and t.paid is true and t.transaction_date <= v_today
                    and (v_snapshot_end is null or t.transaction_date > v_snapshot_end)), 0)
      + coalesce((select sum(case
                    when tr.to_account_id = v_account.id then tr.amount_cents
                    when tr.from_account_id = v_account.id then -tr.amount_cents
                    else 0 end)
                  from public.account_transfers tr
                  where tr.couple_id = v_couple_id and tr.transfer_date <= v_today
                    and (v_snapshot_end is null or tr.transfer_date > v_snapshot_end)
                    and (tr.from_account_id = v_account.id or tr.to_account_id = v_account.id)), 0)
      - coalesce((select sum(gc.amount_cents)
                  from public.goal_contributions gc
                  where gc.account_id = v_account.id and gc.couple_id = v_couple_id
                    and gc.contribution_date <= v_today
                    and (v_snapshot_created_at is null or gc.created_at > v_snapshot_created_at)), 0)
    into v_balance;

    if v_balance < p_current_cents then
      raise exception 'Saldo insuficiente na conta de origem' using errcode = '22023';
    end if;
  elsif p_account_id is not null then
    raise exception 'Não selecione uma conta sem informar um aporte inicial' using errcode = '22023';
  end if;

  insert into public.goals (
    couple_id, created_by, owner_id, scope, name, target_cents,
    current_cents, icon, target_date, completed_at
  ) values (
    v_couple_id, v_user_id, case when p_scope = 'individual' then v_user_id else null end,
    p_scope, trim(p_name), p_target_cents, p_current_cents,
    coalesce(nullif(trim(p_icon), ''), 'sparkles'), p_target_date,
    case when p_current_cents >= p_target_cents then now() else null end
  )
  returning * into v_goal;

  if p_current_cents > 0 then
    insert into public.goal_contributions (
      goal_id, couple_id, account_id, user_id, amount_cents, contribution_date, note
    ) values (
      v_goal.id, v_couple_id, p_account_id, v_user_id, p_current_cents, v_today,
      'Aporte inicial do objetivo'
    );
  end if;

  return v_goal;
end;
$$;

create or replace function public.contribute_to_goal(
  p_goal_id uuid,
  p_account_id uuid,
  p_amount_cents bigint,
  p_note text default null,
  p_contribution_date date default current_date
)
returns public.goals
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_goal public.goals%rowtype;
  v_account public.bank_accounts%rowtype;
  v_couple_id uuid;
  v_snapshot_end date;
  v_snapshot_created_at timestamptz;
  v_snapshot_balance bigint;
  v_balance bigint;
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if v_user_id is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;
  if p_amount_cents is null or p_amount_cents <= 0 or p_amount_cents > 100000000000 then
    raise exception 'Informe um valor de aporte válido' using errcode = '22023';
  end if;
  if p_account_id is null then
    raise exception 'Selecione a conta de origem do aporte' using errcode = '22023';
  end if;
  if p_contribution_date is null or p_contribution_date > v_today then
    raise exception 'A data do aporte não pode ser futura' using errcode = '22023';
  end if;
  if p_note is not null and char_length(p_note) > 160 then
    raise exception 'A observação deve ter até 160 caracteres' using errcode = '22023';
  end if;

  select * into v_goal from public.goals where id = p_goal_id;
  if not found then
    raise exception 'Objetivo não encontrado' using errcode = 'P0002';
  end if;
  v_couple_id := v_goal.couple_id;
  if not exists (
    select 1 from public.couple_members cm
    where cm.couple_id = v_couple_id and cm.user_id = v_user_id
      and (v_goal.scope = 'couple' or v_goal.owner_id = v_user_id)
  ) then
    raise exception 'Objetivo não encontrado' using errcode = '42501';
  end if;

  -- Lock the account before the goal so concurrent deposits/transfers serialize safely.
  select * into v_account
  from public.bank_accounts
  where id = p_account_id and couple_id = v_couple_id and archived_at is null
  for update;
  if not found then
    raise exception 'Conta de origem indisponível' using errcode = '22023';
  end if;

  select * into v_goal from public.goals where id = p_goal_id for update;
  if not found or v_goal.couple_id <> v_couple_id
     or (v_goal.scope = 'individual' and v_goal.owner_id <> v_user_id) then
    raise exception 'Objetivo não encontrado' using errcode = '42501';
  end if;
  if v_goal.current_cents + p_amount_cents > v_goal.target_cents then
    raise exception 'O aporte não pode ultrapassar o valor restante' using errcode = '22023';
  end if;

  select s.period_end, s.created_at, s.closing_balance_cents
  into v_snapshot_end, v_snapshot_created_at, v_snapshot_balance
  from public.bank_statement_imports s
  where s.account_id = v_account.id and s.couple_id = v_couple_id
  order by s.period_end desc, s.created_at desc
  limit 1;

  select
    coalesce(v_snapshot_balance, v_account.initial_cents)
    + coalesce((select sum(a.delta_cents)
                from public.account_adjustments a
                where a.account_id = v_account.id and a.couple_id = v_couple_id
                  and (v_snapshot_created_at is null or a.created_at > v_snapshot_created_at)), 0)
    + coalesce((select sum(case when t.type = 'income' then t.amount_cents else -t.amount_cents end)
                from public.transactions t
                where t.account_id = v_account.id and t.couple_id = v_couple_id
                  and t.paid is true and t.transaction_date <= v_today
                  and (v_snapshot_end is null or t.transaction_date > v_snapshot_end)), 0)
    + coalesce((select sum(case
                  when tr.to_account_id = v_account.id then tr.amount_cents
                  when tr.from_account_id = v_account.id then -tr.amount_cents
                  else 0 end)
                from public.account_transfers tr
                where tr.couple_id = v_couple_id and tr.transfer_date <= v_today
                  and (v_snapshot_end is null or tr.transfer_date > v_snapshot_end)
                  and (tr.from_account_id = v_account.id or tr.to_account_id = v_account.id)), 0)
    - coalesce((select sum(gc.amount_cents)
                from public.goal_contributions gc
                where gc.account_id = v_account.id and gc.couple_id = v_couple_id
                  and gc.contribution_date <= v_today
                  and (v_snapshot_created_at is null or gc.created_at > v_snapshot_created_at)), 0)
  into v_balance;

  if v_balance < p_amount_cents then
    raise exception 'Saldo insuficiente na conta de origem' using errcode = '22023';
  end if;

  insert into public.goal_contributions (
    goal_id, couple_id, account_id, user_id, amount_cents, contribution_date, note
  ) values (
    v_goal.id, v_couple_id, v_account.id, v_user_id, p_amount_cents,
    p_contribution_date, nullif(trim(p_note), '')
  );

  update public.goals
  set current_cents = current_cents + p_amount_cents,
      completed_at = case when current_cents + p_amount_cents >= target_cents then coalesce(completed_at, now()) else null end,
      updated_at = now()
  where id = v_goal.id
  returning * into v_goal;

  return v_goal;
end;
$$;

revoke all on function public.create_goal_with_initial_contribution(text, bigint, bigint, text, text, date, uuid) from public;
grant execute on function public.create_goal_with_initial_contribution(text, bigint, bigint, text, text, date, uuid) to authenticated;

revoke all on function public.contribute_to_goal(uuid, uuid, bigint, text, date) from public;
grant execute on function public.contribute_to_goal(uuid, uuid, bigint, text, date) to authenticated;


-- Transfers must also respect money already reserved in goals.
create or replace function public.create_account_transfer(
  p_from_account_id uuid,
  p_to_account_id uuid,
  p_amount_cents bigint,
  p_description text default ''
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_couple_id uuid;
  v_from public.bank_accounts%rowtype;
  v_to public.bank_accounts%rowtype;
  v_snapshot_end date;
  v_snapshot_created_at timestamptz;
  v_snapshot_balance bigint;
  v_balance bigint;
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_transfer_id uuid;
begin
  if v_user_id is null then
    raise exception 'Sessão inválida' using errcode = '28000';
  end if;

  v_couple_id := public.my_couple_id();
  if v_couple_id is null or not exists (
    select 1 from public.couple_members
    where couple_id = v_couple_id and user_id = v_user_id
  ) then
    raise exception 'Você não faz parte deste casal' using errcode = '42501';
  end if;

  if p_from_account_id is null or p_to_account_id is null
     or p_from_account_id = p_to_account_id then
    raise exception 'Selecione duas contas diferentes' using errcode = '22023';
  end if;
  if p_amount_cents is null or p_amount_cents <= 0 or p_amount_cents > 100000000000 then
    raise exception 'Valor de transferência inválido' using errcode = '22023';
  end if;

  perform 1
  from public.bank_accounts
  where id in (p_from_account_id, p_to_account_id)
  order by id
  for update;

  select * into v_from
  from public.bank_accounts
  where id = p_from_account_id and couple_id = v_couple_id and archived_at is null;
  if not found then
    raise exception 'Conta de origem indisponível' using errcode = '22023';
  end if;

  select * into v_to
  from public.bank_accounts
  where id = p_to_account_id and couple_id = v_couple_id and archived_at is null;
  if not found then
    raise exception 'Conta de destino indisponível' using errcode = '22023';
  end if;

  select s.period_end, s.created_at, s.closing_balance_cents
  into v_snapshot_end, v_snapshot_created_at, v_snapshot_balance
  from public.bank_statement_imports s
  where s.account_id = v_from.id and s.couple_id = v_couple_id
  order by s.period_end desc, s.created_at desc
  limit 1;

  select
    coalesce(v_snapshot_balance, v_from.initial_cents)
    + coalesce((select sum(a.delta_cents)
                from public.account_adjustments a
                where a.account_id = v_from.id and a.couple_id = v_couple_id
                  and (v_snapshot_created_at is null or a.created_at > v_snapshot_created_at)), 0)
    + coalesce((select sum(case when t.type = 'income' then t.amount_cents else -t.amount_cents end)
                from public.transactions t
                where t.account_id = v_from.id and t.couple_id = v_couple_id
                  and t.paid is true and t.transaction_date <= v_today
                  and (v_snapshot_end is null or t.transaction_date > v_snapshot_end)), 0)
    + coalesce((select sum(case
                  when tr.to_account_id = v_from.id then tr.amount_cents
                  when tr.from_account_id = v_from.id then -tr.amount_cents
                  else 0 end)
                from public.account_transfers tr
                where tr.couple_id = v_couple_id and tr.transfer_date <= v_today
                  and (v_snapshot_end is null or tr.transfer_date > v_snapshot_end)
                  and (tr.from_account_id = v_from.id or tr.to_account_id = v_from.id)), 0)
    - coalesce((select sum(gc.amount_cents)
                from public.goal_contributions gc
                where gc.account_id = v_from.id and gc.couple_id = v_couple_id
                  and gc.contribution_date <= v_today
                  and (v_snapshot_created_at is null or gc.created_at > v_snapshot_created_at)), 0)
  into v_balance;

  if v_balance < p_amount_cents then
    raise exception 'Saldo insuficiente na conta de origem' using errcode = '22023';
  end if;

  insert into public.account_transfers (
    couple_id, user_id, from_account_id, to_account_id,
    amount_cents, transfer_date, description
  ) values (
    v_couple_id, v_user_id, p_from_account_id, p_to_account_id,
    p_amount_cents, v_today, left(trim(coalesce(p_description, '')), 120)
  )
  returning id into v_transfer_id;

  return v_transfer_id;
end;
$$;

revoke all on function public.create_account_transfer(uuid, uuid, bigint, text) from public;
grant execute on function public.create_account_transfer(uuid, uuid, bigint, text) to authenticated;
