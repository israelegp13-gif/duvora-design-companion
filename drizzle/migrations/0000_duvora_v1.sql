
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  email text,
  avatar_url text,
  notify_enabled boolean not null default true,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.couples (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Nosso lar',
  created_at timestamptz not null default now()
);
grant select, update on public.couples to authenticated;
grant all on public.couples to service_role;
alter table public.couples enable row level security;

create table public.couple_members (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null unique,
  created_at timestamptz not null default now()
);
create index on public.couple_members (couple_id);
grant select on public.couple_members to authenticated;
grant all on public.couple_members to service_role;
alter table public.couple_members enable row level security;

create or replace function public.my_couple_id()
returns uuid language sql stable security definer set search_path = public as $$
  select couple_id from public.couple_members where user_id = auth.uid()
$$;
revoke execute on function public.my_couple_id() from public, anon;
grant execute on function public.my_couple_id() to authenticated, service_role;

create policy "members read couple" on public.couples for select to authenticated using (id = (select public.my_couple_id()));
create policy "members update couple" on public.couples for update to authenticated using (id = (select public.my_couple_id())) with check (id = (select public.my_couple_id()));
create policy "members read members" on public.couple_members for select to authenticated using (couple_id = (select public.my_couple_id()));
create policy "read own or partner profile" on public.profiles for select to authenticated using (
  id = (select auth.uid()) or id in (select user_id from public.couple_members where couple_id = (select public.my_couple_id()))
);
create policy "insert own profile" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "update own profile" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- max 2 members
create or replace function public.enforce_two_members() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform 1 from public.couples where id = new.couple_id for update;
  if (select count(*) from public.couple_members where couple_id = new.couple_id) >= 2 then
    raise exception 'Este ambiente já possui dois participantes';
  end if;
  return new;
end $$;
create trigger couple_members_limit before insert on public.couple_members for each row execute function public.enforce_two_members();

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  created_by uuid not null,
  invitation_code text not null unique,
  status text not null default 'pending' check (status in ('pending','accepted','revoked')),
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  accepted_by uuid
);
create index on public.invitations (couple_id);
grant select on public.invitations to authenticated;
grant all on public.invitations to service_role;
alter table public.invitations enable row level security;
create policy "members read invitations" on public.invitations for select to authenticated using (couple_id = (select public.my_couple_id()));

create table public.categories (
  id text primary key,
  name text not null,
  type text not null check (type in ('expense','income')),
  icon text not null,
  color text not null,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
grant select on public.categories to authenticated;
grant all on public.categories to service_role;
alter table public.categories enable row level security;
create policy "categories readable" on public.categories for select to authenticated using (true);

insert into public.categories (id,name,type,icon,color,sort) values
('moradia','Moradia','expense','M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z','#1F4D3F',1),
('mercado','Mercado','expense','M5 9h14l-1.5 9h-11zM9 9l2-5M15 9l-2-5','#2F7D5B',2),
('alimentacao','Alimentação','expense','M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M16 3c-2 2-2 6 0 8v10','#A8512F',3),
('transporte','Transporte','expense','M5 5h14v11H5zM5 11h14M8 19v-3M16 19v-3','#B07A12',4),
('lazer','Lazer','expense','M9 18V5l11-2v13M9 18a3 3 0 1 1-3-3M20 16a3 3 0 1 1-3-3','#C0603A',5),
('saude','Saúde','expense','M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z','#8C3B4A',6),
('educacao','Educação','expense','M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5','#3E5C76',7),
('contas','Contas e serviços','expense','M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6','#6B5B3E',8),
('outros_d','Outros','expense','M5 12h.01M12 12h.01M19 12h.01','#7A7468',9),
('salario','Salário','income','M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v10M9.5 9.5c0-1 1-1.5 2.5-1.5s2.5.6 2.5 1.6-1 1.4-2.5 1.8-2.5.8-2.5 1.8 1 1.6 2.5 1.6 2.5-.6 2.5-1.5','#1F6B45',1),
('renda_extra','Renda extra','income','M12 5v14M5 12h14','#4E8A3A',2),
('freelance','Freelance','income','M4 6h16v10H4zM2 19h20','#2F7D5B',3),
('investimentos','Investimentos','income','M4 18l5-6 4 3 7-8M15 7h5v5','#2B6A6E',4),
('outros_r','Outros','income','M5 12h.01M12 12h.01M19 12h.01','#7A7468',5);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null,
  category_id text not null references public.categories(id),
  description text not null default '' check (char_length(description) <= 120),
  amount_cents bigint not null check (amount_cents > 0 and amount_cents <= 100000000000),
  type text not null check (type in ('expense','income')),
  transaction_date date not null,
  is_recurring boolean not null default false,
  recurrence_type text check (recurrence_type in ('weekly','monthly')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((is_recurring and recurrence_type is not null) or (not is_recurring and recurrence_type is null))
);
create index on public.transactions (couple_id, transaction_date desc);
create index on public.transactions (category_id);
grant select, insert, update, delete on public.transactions to authenticated;
grant all on public.transactions to service_role;
alter table public.transactions enable row level security;
create policy "members read tx" on public.transactions for select to authenticated using (couple_id = (select public.my_couple_id()));
create policy "members insert tx" on public.transactions for insert to authenticated with check (couple_id = (select public.my_couple_id()) and user_id = (select auth.uid()));
create policy "members update tx" on public.transactions for update to authenticated using (couple_id = (select public.my_couple_id())) with check (couple_id = (select public.my_couple_id()));
create policy "members delete tx" on public.transactions for delete to authenticated using (couple_id = (select public.my_couple_id()));

create or replace function public.tx_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if (select type from public.categories where id = new.category_id) <> new.type then
    raise exception 'Categoria incompatível com o tipo';
  end if;
  if tg_op = 'UPDATE' then
    new.user_id := old.user_id; new.couple_id := old.couple_id; new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger tx_guard before insert or update on public.transactions for each row execute function public.tx_guard();

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid references public.couples(id) on delete cascade,
  recipient_id uuid not null,
  sender_id uuid,
  type text not null,
  title text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.notifications (recipient_id, created_at desc);
grant select, update, delete on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create policy "own notifications read" on public.notifications for select to authenticated using (recipient_id = (select auth.uid()));
create policy "own notifications update" on public.notifications for update to authenticated using (recipient_id = (select auth.uid())) with check (recipient_id = (select auth.uid()));
create policy "own notifications delete" on public.notifications for delete to authenticated using (recipient_id = (select auth.uid()));

-- profile on signup
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, email, avatar_url)
  values (new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email,'@',1)),
    new.email,
    coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture'))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- notify partner helper
create or replace function public.notify_partner(_couple uuid, _sender uuid, _type text, _title text, _msg text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (couple_id, recipient_id, sender_id, type, title, message)
  select _couple, m.user_id, _sender, _type, _title, _msg
  from public.couple_members m join public.profiles p on p.id = m.user_id
  where m.couple_id = _couple and m.user_id <> coalesce(_sender, '00000000-0000-0000-0000-000000000000'::uuid) and p.notify_enabled;
end $$;
revoke execute on function public.notify_partner(uuid,uuid,text,text,text) from public, anon, authenticated;

create or replace function public.fmt_brl(c bigint) returns text language sql immutable set search_path = public as $$
  select 'R$ ' || replace(replace(replace(to_char(c/100.0, 'FM999G999G999G990D00'), ',', '#'), '.', ','), '#', '.')
$$;

create or replace function public.tx_notify() returns trigger language plpgsql security definer set search_path = public as $$
declare r record; actor uuid := coalesce(auth.uid(), coalesce(new.user_id, old.user_id)); nm text; cat text; kind text;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  select coalesce(nullif(name,''),'Seu parceiro') into nm from public.profiles where id = actor;
  nm := coalesce(nm, 'Seu parceiro');
  select name into cat from public.categories where id = r.category_id;
  kind := case when r.type = 'expense' then 'uma despesa' else 'uma receita' end;
  if tg_op = 'INSERT' then
    perform public.notify_partner(r.couple_id, actor, 'tx_created', 'Nova movimentação', nm || ' registrou ' || kind || ' de ' || public.fmt_brl(r.amount_cents) || ' em ' || cat || '.');
  elsif tg_op = 'UPDATE' then
    perform public.notify_partner(r.couple_id, actor, 'tx_updated', 'Movimentação editada', nm || ' editou ' || kind || ' de ' || public.fmt_brl(r.amount_cents) || ' em ' || cat || '.');
  else
    perform public.notify_partner(r.couple_id, actor, 'tx_deleted', 'Movimentação excluída', nm || ' excluiu ' || kind || ' de ' || public.fmt_brl(r.amount_cents) || ' em ' || cat || '.');
  end if;
  return null;
end $$;
create trigger tx_notify after insert or update or delete on public.transactions for each row execute function public.tx_notify();

-- RPCs
create or replace function public.ensure_couple() returns uuid language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select couple_id into cid from public.couple_members where user_id = auth.uid();
  if cid is not null then return cid; end if;
  insert into public.couples default values returning id into cid;
  insert into public.couple_members (couple_id, user_id) values (cid, auth.uid());
  return cid;
end $$;

create or replace function public.create_invitation() returns text language plpgsql security definer set search_path = public as $$
declare cid uuid; code text; existing text;
begin
  cid := public.ensure_couple();
  if (select count(*) from public.couple_members where couple_id = cid) >= 2 then raise exception 'Seu parceiro já está conectado'; end if;
  select invitation_code into existing from public.invitations where couple_id = cid and status = 'pending' and expires_at > now() order by created_at desc limit 1;
  if existing is not null then return existing; end if;
  code := upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
  insert into public.invitations (couple_id, created_by, invitation_code) values (cid, auth.uid(), code);
  return code;
end $$;

create or replace function public.get_invitation(_code text)
returns table (inviter_name text, inviter_avatar text, valid boolean, reason text)
language plpgsql security definer set search_path = public as $$
declare inv public.invitations;
begin
  select * into inv from public.invitations where invitation_code = upper(trim(_code));
  if inv.id is null then return query select null::text, null::text, false, 'Convite não encontrado'; return; end if;
  return query select p.name, p.avatar_url,
    (inv.status = 'pending' and inv.expires_at > now() and (select count(*) from public.couple_members where couple_id = inv.couple_id) < 2),
    case when inv.status = 'accepted' then 'Este convite já foi usado'
         when inv.status <> 'pending' then 'Convite cancelado'
         when inv.expires_at <= now() then 'Convite expirado'
         when (select count(*) from public.couple_members where couple_id = inv.couple_id) >= 2 then 'Este ambiente já está completo'
         else null end
  from public.profiles p where p.id = inv.created_by;
end $$;

create or replace function public.accept_invitation(_code text) returns uuid language plpgsql security definer set search_path = public as $$
declare inv public.invitations; mine uuid; nm text;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into inv from public.invitations where invitation_code = upper(trim(_code)) for update;
  if inv.id is null then raise exception 'Convite não encontrado'; end if;
  if inv.status <> 'pending' then raise exception 'Este convite já foi usado'; end if;
  if inv.expires_at <= now() then raise exception 'Convite expirado'; end if;
  if inv.created_by = auth.uid() then raise exception 'Você não pode aceitar o próprio convite'; end if;
  select couple_id into mine from public.couple_members where user_id = auth.uid();
  if mine = inv.couple_id then raise exception 'Você já faz parte deste ambiente'; end if;
  if mine is not null then
    if (select count(*) from public.couple_members where couple_id = mine) > 1 then raise exception 'Você já está conectado a outra pessoa'; end if;
    if exists (select 1 from public.transactions where couple_id = mine) then raise exception 'Você já tem movimentações no seu ambiente. Peça para seu parceiro aceitar um convite seu.'; end if;
    delete from public.couple_members where user_id = auth.uid();
    delete from public.couples where id = mine;
  end if;
  insert into public.couple_members (couple_id, user_id) values (inv.couple_id, auth.uid());
  update public.invitations set status = 'accepted', accepted_at = now(), accepted_by = auth.uid() where id = inv.id;
  update public.invitations set status = 'revoked' where couple_id = inv.couple_id and status = 'pending';
  select coalesce(nullif(name,''),'Seu parceiro') into nm from public.profiles where id = auth.uid();
  perform public.notify_partner(inv.couple_id, auth.uid(), 'invite_accepted', 'Convite aceito', coalesce(nm,'Seu parceiro') || ' aceitou seu convite. Agora vocês compartilham as finanças.');
  return inv.couple_id;
end $$;

create or replace function public.disconnect_partner() returns void language plpgsql security definer set search_path = public as $$
declare cid uuid; partner uuid; nm text; newc uuid;
begin
  cid := public.my_couple_id();
  if cid is null then raise exception 'Sem ambiente'; end if;
  select user_id into partner from public.couple_members where couple_id = cid and user_id <> auth.uid();
  if partner is null then raise exception 'Nenhum parceiro conectado'; end if;
  select coalesce(nullif(name,''),'Seu parceiro') into nm from public.profiles where id = auth.uid();
  delete from public.couple_members where user_id = partner;
  insert into public.couples default values returning id into newc;
  insert into public.couple_members (couple_id, user_id) values (newc, partner);
  insert into public.notifications (couple_id, recipient_id, sender_id, type, title, message)
  values (newc, partner, auth.uid(), 'disconnected', 'Conexão encerrada', coalesce(nm,'Seu parceiro') || ' encerrou a conexão do casal.');
end $$;

revoke execute on function public.ensure_couple(), public.create_invitation(), public.accept_invitation(text), public.disconnect_partner(), public.get_invitation(text) from public, anon;
grant execute on function public.ensure_couple(), public.create_invitation(), public.accept_invitation(text), public.disconnect_partner(), public.get_invitation(text) to authenticated;

-- realtime doorbell
create or replace function public.ring_couple() returns trigger language plpgsql security definer set search_path = '' as $$
declare cid uuid;
begin
  if tg_op = 'DELETE' then cid := old.couple_id; else cid := new.couple_id; end if;
  if cid is not null then
    perform realtime.send(jsonb_build_object('t', tg_table_name), 'changed', 'couple:' || cid::text, true);
  end if;
  if tg_op = 'UPDATE' and old.couple_id is distinct from new.couple_id and old.couple_id is not null then
    perform realtime.send(jsonb_build_object('t', tg_table_name), 'changed', 'couple:' || old.couple_id::text, true);
  end if;
  return null;
end $$;
create trigger ring_tx after insert or update or delete on public.transactions for each row execute function public.ring_couple();
create trigger ring_members after insert or update or delete on public.couple_members for each row execute function public.ring_couple();
create trigger ring_notif after insert or update or delete on public.notifications for each row execute function public.ring_couple();

create or replace function public.ring_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send('{}'::jsonb, 'changed', 'user:' || coalesce(new.user_id, old.user_id)::text, true);
  return null;
end $$;
create trigger ring_member_user after insert or delete on public.couple_members for each row execute function public.ring_user();

create policy "couple and user topics" on realtime.messages for select to authenticated using (
  realtime.topic() = 'couple:' || (select public.my_couple_id())::text
  or realtime.topic() = 'user:' || (select auth.uid())::text
);
