-- Keep category validation aligned with the expanded frontend icon catalog.
-- Icon paths are SVG path data, so validate presence/size here; the UI catalog
-- remains the source of selectable symbols.
create or replace function public.custom_category_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.couple_id is not null then
    if char_length(trim(new.name)) not between 1 and 60 then
      raise exception 'Informe um nome de até 60 caracteres';
    end if;

    if new.color not in (
      'oklch(0.344 0.035 169.5)',
      'oklch(0.56 0.06 160)',
      'oklch(0.52 0.1 45)',
      'oklch(0.48 0.09 70)',
      'oklch(0.45 0.09 155)',
      'oklch(0.398 0.07 227.392)'
    ) then
      raise exception 'Escolha uma cor da paleta';
    end if;

    if new.icon is null or char_length(new.icon) not between 1 and 1000 then
      raise exception 'Escolha um ícone válido';
    end if;

    new.name := trim(new.name);
  end if;

  return new;
end;
$$;
