create or replace function public.create_couple_category(p_id uuid, p_name text, p_type text, p_icon text, p_color text, p_limit_cents bigint default 0) returns public.categories language plpgsql security invoker set search_path = '' as $$
declare cid uuid := public.my_couple_id(); result public.categories; v_category_id text := 'custom_' || p_id::text;
begin
  if auth.uid() is null or cid is null then raise exception 'Entre na sua conta para criar uma categoria'; end if;
  if p_id is null or p_name is null or char_length(trim(p_name)) not between 1 and 60 or p_type is null or p_type not in ('expense','income') or p_icon is null or p_color is null then raise exception 'Confira os dados da categoria'; end if;
  if p_limit_cents is null or p_limit_cents < 0 or p_limit_cents > 100000000000 or (p_type = 'income' and p_limit_cents <> 0) then raise exception 'Informe um limite válido apenas para despesas'; end if;
  insert into public.categories(id,name,type,icon,color,sort,couple_id)
  values(v_category_id,trim(p_name),p_type,p_icon,p_color,1000,cid) on conflict (id) do nothing;
  select * into result from public.categories c where c.id = v_category_id and c.couple_id = cid;
  if result.id is null then raise exception 'Não foi possível criar a categoria'; end if;
  if result.name <> trim(p_name) or result.type <> p_type or result.icon <> p_icon or result.color <> p_color then raise exception 'Esta tentativa já foi salva; abra uma nova categoria'; end if;
  if p_limit_cents > 0 then
    insert into public.category_limits(couple_id,category_id,limit_cents) values(cid,v_category_id,p_limit_cents) on conflict (couple_id,category_id) do nothing;
  end if;
  return result;
end $$;
