create table public.category_limits (
  couple_id uuid not null references public.couples(id) on delete cascade,
  category_id text not null references public.categories(id),
  limit_cents bigint not null check (limit_cents > 0 and limit_cents <= 100000000000),
  updated_by uuid,
  updated_at timestamptz not null default now(),
  primary key (couple_id, category_id)
);
grant select, insert, update, delete on public.category_limits to authenticated;
grant all on public.category_limits to service_role;
alter table public.category_limits enable row level security;
create policy "members read limits" on public.category_limits for select to authenticated using (couple_id = (select public.my_couple_id()));
create policy "members insert limits" on public.category_limits for insert to authenticated with check (couple_id = (select public.my_couple_id()));
create policy "members update limits" on public.category_limits for update to authenticated using (couple_id = (select public.my_couple_id())) with check (couple_id = (select public.my_couple_id()));
create policy "members delete limits" on public.category_limits for delete to authenticated using (couple_id = (select public.my_couple_id()));

create or replace function public.limit_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if (select type from public.categories where id = new.category_id) <> 'expense' then
    raise exception 'Limites só valem para despesas';
  end if;
  if tg_op = 'UPDATE' then new.couple_id := old.couple_id; new.category_id := old.category_id; end if;
  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end $$;
create trigger limit_guard before insert or update on public.category_limits for each row execute function public.limit_guard();

create or replace function public.limit_notify() returns trigger language plpgsql security definer set search_path = public as $$
declare actor uuid := auth.uid(); nm text; cat text; r record;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  if tg_op = 'UPDATE' and old.limit_cents = new.limit_cents then return null; end if;
  select coalesce(nullif(split_part(name,' ',1),''),'Seu parceiro') into nm from public.profiles where id = actor;
  nm := coalesce(nm, 'Seu parceiro');
  select name into cat from public.categories where id = r.category_id;
  if tg_op = 'DELETE' then
    perform public.notify_partner(r.couple_id, actor, 'limit_removed', 'Limite removido', nm || ' removeu o teto de ' || cat || '.');
  else
    perform public.notify_partner(r.couple_id, actor, 'limit_set', 'Novo limite', nm || ' definiu o teto de ' || cat || ' em ' || public.fmt_brl(r.limit_cents) || '/mês.');
  end if;
  return null;
end $$;
revoke execute on function public.limit_notify() from public, anon, authenticated;
create trigger limit_notify after insert or update or delete on public.category_limits for each row execute function public.limit_notify();
create trigger ring_limits after insert or update or delete on public.category_limits for each row execute function public.ring_couple();