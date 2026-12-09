alter table public.categories add column couple_id uuid references public.couples(id);
create index categories_couple_id_idx on public.categories(couple_id);
-- Keep the existing global text primary key and all foreign keys unchanged.
drop policy "signed-in users read categories" on public.categories;
create policy "read global or own couple categories" on public.categories for select to authenticated using (couple_id is null or couple_id = (select public.my_couple_id()));
grant insert on public.categories to authenticated;
create policy "members create couple categories" on public.categories for insert to authenticated with check (couple_id is not null and couple_id = (select public.my_couple_id()));

create function public.custom_category_guard() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.couple_id is not null then
    if char_length(trim(new.name)) not between 1 and 60 then raise exception 'Informe um nome de até 60 caracteres'; end if;
    if new.color not in ('oklch(0.344 0.035 169.5)', 'oklch(0.56 0.06 160)', 'oklch(0.52 0.1 45)', 'oklch(0.48 0.09 70)', 'oklch(0.45 0.09 155)', 'oklch(0.398 0.07 227.392)') then raise exception 'Escolha uma cor da paleta'; end if;
    if new.icon not in ('M3 11l9-8 9 8v9H3zM9 20v-6h6v6','M6 7h12l2 14H4zM9 7V5a3 3 0 0 1 6 0v2','M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z','M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5','M4 6h16v14H4zM8 6V3h8v3M4 11h16','M12 5v14M5 12h14') then raise exception 'Escolha um ícone da lista'; end if;
    new.name := trim(new.name);
  end if;
  return new;
end $$;
create trigger custom_category_guard before insert or update on public.categories for each row execute function public.custom_category_guard();
create trigger ring_categories after insert or update or delete on public.categories for each row execute function public.ring_couple();

-- Additional guards preserve existing validation and transfer behavior.
create function public.category_reference_guard() returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.categories c where c.id = new.category_id and (c.couple_id is null or c.couple_id = new.couple_id)) then
    raise exception 'Categoria indisponível para este casal';
  end if;
  return new;
end $$;
create trigger zz_category_reference_guard before insert or update on public.transactions for each row execute function public.category_reference_guard();
create trigger zz_category_reference_guard before insert or update on public.category_limits for each row execute function public.category_reference_guard();

-- Invoker function: RLS applies. A stable request UUID makes retry idempotent.
create function public.create_couple_category(p_id uuid, p_name text, p_type text, p_icon text, p_color text, p_limit_cents bigint default 0) returns public.categories language plpgsql security invoker set search_path = '' as $$
declare cid uuid := public.my_couple_id(); result public.categories; category_id text := 'custom_' || p_id::text;
begin
  if auth.uid() is null or cid is null then raise exception 'Entre na sua conta para criar uma categoria'; end if;
  if p_id is null or p_name is null or char_length(trim(p_name)) not between 1 and 60 or p_type is null or p_type not in ('expense','income') or p_icon is null or p_color is null then raise exception 'Confira os dados da categoria'; end if;
  if p_limit_cents is null or p_limit_cents < 0 or p_limit_cents > 100000000000 or (p_type = 'income' and p_limit_cents <> 0) then raise exception 'Informe um limite válido apenas para despesas'; end if;
  insert into public.categories(id,name,type,icon,color,sort,couple_id)
  values(category_id,trim(p_name),p_type,p_icon,p_color,1000,cid) on conflict (id) do nothing;
  select * into result from public.categories where id = category_id and couple_id = cid;
  if result.id is null then raise exception 'Não foi possível criar a categoria'; end if;
  if result.name <> trim(p_name) or result.type <> p_type or result.icon <> p_icon or result.color <> p_color then raise exception 'Esta tentativa já foi salva; abra uma nova categoria'; end if;
  if p_limit_cents > 0 then
    insert into public.category_limits(couple_id,category_id,limit_cents) values(cid,category_id,p_limit_cents) on conflict (couple_id,category_id) do nothing;
  end if;
  return result;
end $$;
revoke execute on function public.create_couple_category(uuid,text,text,text,text,bigint) from public, anon;
grant execute on function public.create_couple_category(uuid,text,text,text,text,bigint) to authenticated;
comment on column public.categories.couple_id is 'NULL = shared default; otherwise private to the owning couple. Existing globally unique text IDs and referencing FKs are preserved.';
comment on function public.create_couple_category(uuid,text,text,text,text,bigint) is 'Atomic and idempotent category + optional monthly limit. Zero means no limit. Invoker RLS derives couple from caller.';
