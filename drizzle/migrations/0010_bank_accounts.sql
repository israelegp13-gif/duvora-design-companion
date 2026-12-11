create table public.bank_accounts (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id),
  owner_id uuid,
  created_by uuid not null default auth.uid(),
  bank text not null check (char_length(trim(bank)) between 1 and 60),
  name text not null check (char_length(trim(name)) between 1 and 60),
  kind text not null check (kind in ('checking','savings','wallet')),
  initial_cents bigint not null default 0 check (abs(initial_cents) <= 100000000000),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index bank_accounts_couple_idx on public.bank_accounts(couple_id);

create table public.account_adjustments (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.bank_accounts(id),
  couple_id uuid not null references public.couples(id),
  user_id uuid not null default auth.uid(),
  delta_cents bigint not null check (delta_cents <> 0 and abs(delta_cents) <= 100000000000),
  reason text not null default '' check (char_length(reason) <= 200),
  created_at timestamptz not null default now()
);
create index account_adjustments_account_idx on public.account_adjustments(account_id);
create index account_adjustments_couple_idx on public.account_adjustments(couple_id);

create table public.account_transfers (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id),
  user_id uuid not null default auth.uid(),
  from_account_id uuid not null references public.bank_accounts(id),
  to_account_id uuid not null references public.bank_accounts(id),
  amount_cents bigint not null check (amount_cents > 0 and amount_cents <= 100000000000),
  transfer_date date not null,
  description text not null default '' check (char_length(description) <= 120),
  created_at timestamptz not null default now(),
  check (from_account_id <> to_account_id)
);
create index account_transfers_couple_idx on public.account_transfers(couple_id);
create index account_transfers_from_idx on public.account_transfers(from_account_id);
create index account_transfers_to_idx on public.account_transfers(to_account_id);

alter table public.transactions add column account_id uuid references public.bank_accounts(id);
create index transactions_account_idx on public.transactions(account_id) where account_id is not null;

-- Guards
create or replace function public.bank_account_guard() returns trigger language plpgsql set search_path to 'public' as $$
begin
  if tg_op = 'UPDATE' then
    if current_setting('duvora.allow_couple_transfer', true) is distinct from 'on' then
      new.couple_id := old.couple_id;
    end if;
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    new.initial_cents := old.initial_cents;
  end if;
  if new.owner_id is not null and (tg_op = 'INSERT' or new.owner_id is distinct from old.owner_id)
     and not exists (select 1 from public.couple_members m where m.couple_id = new.couple_id and m.user_id = new.owner_id) then
    raise exception 'Titular precisa ser membro do casal';
  end if;
  new.bank := trim(new.bank);
  new.name := trim(new.name);
  new.updated_at := now();
  return new;
end $$;
create trigger bank_account_guard before insert or update on public.bank_accounts for each row execute function public.bank_account_guard();

create or replace function public.account_ref_guard() returns trigger language plpgsql set search_path to 'public' as $$
begin
  if current_setting('duvora.allow_couple_transfer', true) = 'on' then return new; end if;
  if tg_table_name = 'transactions' then
    if new.account_id is not null and (tg_op = 'INSERT' or new.account_id is distinct from old.account_id)
       and not exists (select 1 from public.bank_accounts a where a.id = new.account_id and a.couple_id = new.couple_id and a.archived_at is null) then
      raise exception 'Conta indisponível';
    end if;
  elsif tg_table_name = 'account_adjustments' then
    if not exists (select 1 from public.bank_accounts a where a.id = new.account_id and a.couple_id = new.couple_id) then
      raise exception 'Conta indisponível';
    end if;
  elsif tg_table_name = 'account_transfers' then
    if tg_op = 'UPDATE' then new.couple_id := old.couple_id; new.user_id := old.user_id; new.created_at := old.created_at; end if;
    if (select count(*) from public.bank_accounts a where a.id in (new.from_account_id, new.to_account_id) and a.couple_id = new.couple_id) <> 2 then
      raise exception 'Conta indisponível';
    end if;
  end if;
  return new;
end $$;
create trigger zz_account_ref_guard before insert or update on public.transactions for each row execute function public.account_ref_guard();
create trigger zz_account_ref_guard before insert on public.account_adjustments for each row execute function public.account_ref_guard();
create trigger zz_account_ref_guard before insert or update on public.account_transfers for each row execute function public.account_ref_guard();

-- Live sync doorbells
create trigger ring_accounts after insert or update or delete on public.bank_accounts for each row execute function public.ring_couple();
create trigger ring_adjustments after insert or update or delete on public.account_adjustments for each row execute function public.ring_couple();
create trigger ring_transfers after insert or update or delete on public.account_transfers for each row execute function public.ring_couple();

-- Access
grant select, insert, update, delete on public.bank_accounts to authenticated;
grant select, insert on public.account_adjustments to authenticated;
grant select, insert, update, delete on public.account_transfers to authenticated;
alter table public.bank_accounts enable row level security;
alter table public.account_adjustments enable row level security;
alter table public.account_transfers enable row level security;

create policy "members read accounts" on public.bank_accounts for select to authenticated using (couple_id = (select public.my_couple_id()));
create policy "members insert accounts" on public.bank_accounts for insert to authenticated with check (couple_id = (select public.my_couple_id()) and created_by = (select auth.uid()));
create policy "members update accounts" on public.bank_accounts for update to authenticated using (couple_id = (select public.my_couple_id())) with check (couple_id = (select public.my_couple_id()));
create policy "members delete accounts" on public.bank_accounts for delete to authenticated using (couple_id = (select public.my_couple_id()));

create policy "members read adjustments" on public.account_adjustments for select to authenticated using (couple_id = (select public.my_couple_id()));
create policy "members insert adjustments" on public.account_adjustments for insert to authenticated with check (couple_id = (select public.my_couple_id()) and user_id = (select auth.uid()));

create policy "members read transfers" on public.account_transfers for select to authenticated using (couple_id = (select public.my_couple_id()));
create policy "members insert transfers" on public.account_transfers for insert to authenticated with check (couple_id = (select public.my_couple_id()) and user_id = (select auth.uid()));
create policy "members update transfers" on public.account_transfers for update to authenticated using (couple_id = (select public.my_couple_id())) with check (couple_id = (select public.my_couple_id()));
create policy "members delete transfers" on public.account_transfers for delete to authenticated using (couple_id = (select public.my_couple_id()));

-- Invite acceptance: accounts follow the invitee's transactions into the shared environment.
CREATE OR REPLACE FUNCTION public.accept_invitation(_code text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  inv public.invitations;
  mine uuid;
  nm text;
  member_count integer;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select * into inv from public.invitations where invitation_code = upper(trim(_code)) for update;

  if inv.id is null then raise exception 'Convite não encontrado'; end if;
  if inv.status <> 'pending' then raise exception 'Este convite já foi usado'; end if;
  if inv.expires_at <= now() then raise exception 'Convite expirado'; end if;
  if inv.created_by = auth.uid() then raise exception 'Você não pode aceitar o próprio convite'; end if;

  perform 1 from public.couples where id = inv.couple_id for update;

  if not exists (select 1 from public.couple_members where couple_id = inv.couple_id and user_id = inv.created_by) then
    raise exception 'O ambiente de quem enviou o convite não está mais disponível';
  end if;

  select count(*) into member_count from public.couple_members where couple_id = inv.couple_id;
  if member_count >= 2 then raise exception 'Este ambiente já está completo'; end if;

  select couple_id into mine from public.couple_members where user_id = auth.uid();
  if mine = inv.couple_id then raise exception 'Você já faz parte deste ambiente'; end if;

  if mine is not null then
    perform 1 from public.couples where id = mine for update;
    select count(*) into member_count from public.couple_members where couple_id = mine;
    if member_count > 1 then
      raise exception 'Você já está conectado a outra pessoa. Desconecte-se antes de aceitar um novo convite.';
    end if;

    insert into public.category_limits as existing (couple_id, category_id, limit_cents, updated_by)
    select inv.couple_id, category_id, limit_cents, updated_by from public.category_limits where couple_id = mine
    on conflict (couple_id, category_id)
    do update set limit_cents = greatest(existing.limit_cents, excluded.limit_cents),
           updated_by = coalesce(excluded.updated_by, existing.updated_by), updated_at = now();

    perform set_config('duvora.allow_couple_transfer', 'on', true);
    update public.bank_accounts set couple_id = inv.couple_id where couple_id = mine;
    update public.account_adjustments set couple_id = inv.couple_id where couple_id = mine;
    update public.account_transfers set couple_id = inv.couple_id where couple_id = mine;
    update public.transactions set couple_id = inv.couple_id where couple_id = mine;
    perform set_config('duvora.allow_couple_transfer', 'off', true);

    update public.notifications set couple_id = inv.couple_id where couple_id = mine;

    delete from public.couple_members where couple_id = mine and user_id = auth.uid();
    delete from public.couples where id = mine;
  end if;

  insert into public.couple_members (couple_id, user_id) values (inv.couple_id, auth.uid());

  update public.invitations set status = 'accepted', accepted_at = now(), accepted_by = auth.uid() where id = inv.id;
  update public.invitations set status = 'revoked' where couple_id = inv.couple_id and status = 'pending' and id <> inv.id;

  select coalesce(nullif(name, ''), 'Seu parceiro') into nm from public.profiles where id = auth.uid();

  perform public.notify_partner(inv.couple_id, auth.uid(), 'invite_accepted', 'Convite aceito',
    coalesce(nm, 'Seu parceiro') || ' aceitou seu convite. Agora vocês compartilham as finanças.');

  return inv.couple_id;
end
$function$;