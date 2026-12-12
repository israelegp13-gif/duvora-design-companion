-- Hardening: SECURITY DEFINER functions must not rely on a mutable schema search_path.
create or replace function public.couple_alignment_comparison()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  cid uuid;
  partner_id uuid;
  mine public.couple_alignment%rowtype;
  theirs public.couple_alignment%rowtype;
  my_name text;
  partner_name text;
  base jsonb;
begin
  if uid is null then
    raise exception 'Não autenticado';
  end if;

  select cm.couple_id into cid
  from public.couple_members cm
  where cm.user_id = uid;

  if cid is null then
    return jsonb_build_object(
      'available', false,
      'partner_completed', false,
      'partner_consented', false,
      'meeting_date', null
    );
  end if;

  select cm.user_id into partner_id
  from public.couple_members cm
  where cm.couple_id = cid and cm.user_id <> uid
  limit 1;

  select * into mine
  from public.couple_alignment a
  where a.user_id = uid;

  if partner_id is not null then
    select * into theirs
    from public.couple_alignment a
    where a.user_id = partner_id;
  end if;

  base := jsonb_build_object(
    'available', false,
    'partner_completed', coalesce(theirs.completed_at is not null, false),
    'partner_consented', coalesce(theirs.share_consent, false),
    'meeting_date', (
      select am.meeting_date
      from public.alignment_meetings am
      where am.couple_id = cid
    )
  );

  -- Never disclose any partner answer until both people completed and consented.
  if partner_id is null
    or mine.completed_at is null
    or theirs.completed_at is null
    or mine.share_consent is not true
    or theirs.share_consent is not true then
    return base;
  end if;

  select nullif(p.name, '') into my_name
  from public.profiles p where p.id = uid;

  select nullif(p.name, '') into partner_name
  from public.profiles p where p.id = partner_id;

  -- Explicit allow-list: financial balances, income and all other private answers stay private.
  return base || jsonb_build_object(
    'available', true,
    'me', jsonb_build_object(
      'name', coalesce(nullif(mine.answers ->> 'name', ''), my_name, 'Você'),
      'accounts', mine.answers ->> 'accounts',
      'dates', mine.answers ->> 'dates',
      'autonomy', mine.answers ->> 'autonomy',
      'unexpected', mine.answers ->> 'unexpected',
      'home', mine.answers ->> 'home'
    ),
    'partner', jsonb_build_object(
      'name', coalesce(nullif(theirs.answers ->> 'name', ''), partner_name, 'Parceiro(a)'),
      'accounts', theirs.answers ->> 'accounts',
      'dates', theirs.answers ->> 'dates',
      'autonomy', theirs.answers ->> 'autonomy',
      'unexpected', theirs.answers ->> 'unexpected',
      'home', theirs.answers ->> 'home'
    )
  );
end;
$$;

create or replace function public.schedule_alignment_meeting(p_date date)
returns date
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  cid uuid;
  eligible boolean;
begin
  if uid is null then
    raise exception 'Não autenticado';
  end if;

  if p_date is null or p_date < current_date then
    raise exception 'Escolha hoje ou uma data futura';
  end if;

  select cm.couple_id into cid
  from public.couple_members cm
  where cm.user_id = uid;

  if cid is null then
    raise exception 'Casal não conectado';
  end if;

  select count(*) = 2 into eligible
  from public.couple_alignment a
  join public.couple_members cm on cm.user_id = a.user_id
  where cm.couple_id = cid
    and a.completed_at is not null
    and a.share_consent is true;

  if not eligible then
    raise exception 'A comparação precisa estar liberada pelos dois';
  end if;

  insert into public.alignment_meetings (couple_id, meeting_date, created_by)
  values (cid, p_date, uid)
  on conflict (couple_id) do update
    set meeting_date = excluded.meeting_date,
        created_by = excluded.created_by,
        updated_at = now();

  return p_date;
end;
$$;

revoke all on function public.couple_alignment_comparison() from public, anon;
revoke all on function public.schedule_alignment_meeting(date) from public, anon;
grant execute on function public.couple_alignment_comparison() to authenticated, service_role;
grant execute on function public.schedule_alignment_meeting(date) to authenticated, service_role;
