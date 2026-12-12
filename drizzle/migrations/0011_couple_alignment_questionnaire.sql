create table public.couple_alignment (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  answers jsonb not null default '{}'::jsonb,
  current_step text not null default 'name',
  completed_at timestamptz,
  share_consent boolean not null default false,
  consent_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint couple_alignment_answers_object check (jsonb_typeof(answers) = 'object'),
  constraint couple_alignment_answers_size check (pg_column_size(answers) <= 65536),
  constraint couple_alignment_step_size check (char_length(current_step) <= 40),
  constraint couple_alignment_consent_complete check (not share_consent or completed_at is not null),
  constraint couple_alignment_consent_date check (share_consent = (consent_at is not null))
);
comment on table public.couple_alignment is 'Private individual questionnaire. Partner answers are never directly readable; use couple_alignment_comparison().';
comment on column public.couple_alignment.answers is 'Private answers, including optional balance_cents/income_cents which are never returned by comparison.';
grant select, insert, update, delete on public.couple_alignment to authenticated;
grant all on public.couple_alignment to service_role;
alter table public.couple_alignment enable row level security;
create policy "read own alignment" on public.couple_alignment for select to authenticated using (user_id = (select auth.uid()));
create policy "create own alignment" on public.couple_alignment for insert to authenticated with check (user_id = (select auth.uid()));
create policy "update own alignment" on public.couple_alignment for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "delete own alignment" on public.couple_alignment for delete to authenticated using (user_id = (select auth.uid()));

create or replace function public.couple_alignment_guard()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if new.answers ? 'name' and (jsonb_typeof(new.answers -> 'name') <> 'string' or char_length(new.answers ->> 'name') > 80) then
    raise exception 'Nome do questionário inválido';
  end if;
  if new.answers ? 'home_note' and (jsonb_typeof(new.answers -> 'home_note') <> 'string' or char_length(new.answers ->> 'home_note') > 500) then
    raise exception 'Observação do questionário inválida';
  end if;
  if new.answers ? 'balance_cents' and (jsonb_typeof(new.answers -> 'balance_cents') <> 'number' or (new.answers ->> 'balance_cents')::numeric < 0 or (new.answers ->> 'balance_cents')::numeric > 1000000000000) then
    raise exception 'Saldo opcional inválido';
  end if;
  if new.answers ? 'income_cents' and (jsonb_typeof(new.answers -> 'income_cents') <> 'number' or (new.answers ->> 'income_cents')::numeric < 0 or (new.answers ->> 'income_cents')::numeric > 1000000000000) then
    raise exception 'Receita opcional inválida';
  end if;
  if new.answers ? 'pay_day' and (jsonb_typeof(new.answers -> 'pay_day') <> 'number' or (new.answers ->> 'pay_day')::integer not between 1 and 31) then
    raise exception 'Dia de recebimento inválido';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger couple_alignment_guard before insert or update on public.couple_alignment for each row execute function public.couple_alignment_guard();

create or replace function public.ring_couple_alignment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare cid uuid;
begin
  select couple_id into cid from public.couple_members where user_id = coalesce(new.user_id, old.user_id);
  if cid is not null then
    perform realtime.send('{}'::jsonb, 'changed', 'couple:' || cid::text, true);
  end if;
  return null;
end $$;
create trigger ring_couple_alignment after insert or update or delete on public.couple_alignment for each row execute function public.ring_couple_alignment();

create table public.alignment_meetings (
  couple_id uuid primary key references public.couples(id) on delete cascade,
  meeting_date date not null,
  created_by uuid not null references public.profiles(id) on delete cascade,
  updated_at timestamptz not null default now()
);
grant select on public.alignment_meetings to authenticated;
grant all on public.alignment_meetings to service_role;
alter table public.alignment_meetings enable row level security;
create policy "members read alignment meeting" on public.alignment_meetings for select to authenticated using (couple_id = (select public.my_couple_id()));
create trigger ring_alignment_meeting after insert or update or delete on public.alignment_meetings for each row execute function public.ring_couple();

create or replace function public.couple_alignment_comparison()
returns jsonb language plpgsql stable security definer set search_path = public as $$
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
  if uid is null then raise exception 'Não autenticado'; end if;
  select couple_id into cid from public.couple_members where user_id = uid;
  if cid is null then return jsonb_build_object('available', false, 'partner_completed', false, 'partner_consented', false); end if;
  select user_id into partner_id from public.couple_members where couple_id = cid and user_id <> uid limit 1;
  select * into mine from public.couple_alignment where user_id = uid;
  if partner_id is not null then select * into theirs from public.couple_alignment where user_id = partner_id; end if;
  base := jsonb_build_object(
    'available', false,
    'partner_completed', coalesce(theirs.completed_at is not null, false),
    'partner_consented', coalesce(theirs.share_consent, false),
    'meeting_date', (select meeting_date from public.alignment_meetings where couple_id = cid)
  );
  if partner_id is null or mine.completed_at is null or theirs.completed_at is null or not mine.share_consent or not theirs.share_consent then
    return base;
  end if;
  select nullif(name, '') into my_name from public.profiles where id = uid;
  select nullif(name, '') into partner_name from public.profiles where id = partner_id;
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
end $$;

create or replace function public.schedule_alignment_meeting(p_date date)
returns date language plpgsql volatile security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  cid uuid;
  eligible boolean;
begin
  if uid is null then raise exception 'Não autenticado'; end if;
  if p_date is null or p_date < current_date then raise exception 'Escolha hoje ou uma data futura'; end if;
  select couple_id into cid from public.couple_members where user_id = uid;
  if cid is null then raise exception 'Casal não conectado'; end if;
  select count(*) = 2 into eligible
  from public.couple_alignment a
  join public.couple_members m on m.user_id = a.user_id
  where m.couple_id = cid and a.completed_at is not null and a.share_consent;
  if not eligible then raise exception 'A comparação precisa estar liberada pelos dois'; end if;
  insert into public.alignment_meetings (couple_id, meeting_date, created_by)
  values (cid, p_date, uid)
  on conflict (couple_id) do update set meeting_date = excluded.meeting_date, created_by = excluded.created_by, updated_at = now();
  return p_date;
end $$;

revoke execute on function public.couple_alignment_comparison(), public.schedule_alignment_meeting(date) from public, anon;
grant execute on function public.couple_alignment_comparison(), public.schedule_alignment_meeting(date) to authenticated, service_role;
