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
  where id = p_from_account_id
    and couple_id = v_couple_id
    and archived_at is null;

  if not found then
    raise exception 'Conta de origem indisponível' using errcode = '22023';
  end if;

  select * into v_to
  from public.bank_accounts
  where id = p_to_account_id
    and couple_id = v_couple_id
    and archived_at is null;

  if not found then
    raise exception 'Conta de destino indisponível' using errcode = '22023';
  end if;

  select s.period_end, s.closing_balance_cents
  into v_snapshot_end, v_snapshot_balance
  from public.bank_statement_imports s
  where s.account_id = v_from.id and s.couple_id = v_couple_id
  order by s.period_end desc, s.created_at desc
  limit 1;

  select
    coalesce(v_snapshot_balance, v_from.initial_cents)
    + coalesce((select sum(a.delta_cents)
                from public.account_adjustments a
                where a.account_id = v_from.id and a.couple_id = v_couple_id
                  and (v_snapshot_end is null or (a.created_at at time zone 'UTC')::date > v_snapshot_end)), 0)
    + coalesce((select sum(case when t.type = 'income' then t.amount_cents else -t.amount_cents end)
                from public.transactions t
                where t.account_id = v_from.id
                  and t.couple_id = v_couple_id
                  and t.paid is true
                  and t.transaction_date <= v_today
                  and (v_snapshot_end is null or t.transaction_date > v_snapshot_end)), 0)
    + coalesce((select sum(case
                  when tr.to_account_id = v_from.id then tr.amount_cents
                  when tr.from_account_id = v_from.id then -tr.amount_cents
                  else 0 end)
                from public.account_transfers tr
                where tr.couple_id = v_couple_id
                  and tr.transfer_date <= v_today
                  and (v_snapshot_end is null or tr.transfer_date > v_snapshot_end)
                  and (tr.from_account_id = v_from.id or tr.to_account_id = v_from.id)), 0)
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