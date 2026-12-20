-- Expose the new contribution theme instead of the retired dates question.
-- Partner answers remain hidden until both people complete and consent.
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

  select * into mine from public.couple_alignment a where a.user_id = uid;
  if partner_id is not null then
    select * into theirs from public.couple_alignment a where a.user_id = partner_id;
  end if;

  base := jsonb_build_object(
    'available', false,
    'partner_completed', coalesce(theirs.completed_at is not null, false),
    'partner_consented', coalesce(theirs.share_consent, false),
    'meeting_date', (
      select am.meeting_date from public.alignment_meetings am where am.couple_id = cid
    )
  );

  if partner_id is null
    or mine.completed_at is null
    or theirs.completed_at is null
    or mine.share_consent is not true
    or theirs.share_consent is not true then
    return base;
  end if;

  select nullif(p.name, '') into my_name from public.profiles p where p.id = uid;
  select nullif(p.name, '') into partner_name from public.profiles p where p.id = partner_id;

  return base || jsonb_build_object(
    'available', true,
    'me', jsonb_build_object(
      'name', coalesce(my_name, 'Você'),
      'accounts', mine.answers ->> 'accounts',
      'contribution', mine.answers -> 'contribution',
      'autonomy', mine.answers ->> 'autonomy',
      'unexpected', mine.answers ->> 'unexpected',
      'home', mine.answers ->> 'home'
    ),
    'partner', jsonb_build_object(
      'name', coalesce(partner_name, 'Parceiro(a)'),
      'accounts', theirs.answers ->> 'accounts',
      'contribution', theirs.answers -> 'contribution',
      'autonomy', theirs.answers ->> 'autonomy',
      'unexpected', theirs.answers ->> 'unexpected',
      'home', theirs.answers ->> 'home'
    )
  );
end;
$$;

revoke all on function public.couple_alignment_comparison() from public, anon;
grant execute on function public.couple_alignment_comparison() to authenticated, service_role;
