-- Aura: guided conversations, private participant reflections and notification links.
create table public.aura_conversations (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  trigger_key text not null,
  audience text not null check (audience in ('couple', 'individual')),
  created_by uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  message text not null check (char_length(message) between 1 and 600),
  topic text not null check (char_length(topic) between 1 and 80),
  prompts jsonb not null check (case when jsonb_typeof(prompts) = 'array' then jsonb_array_length(prompts) between 2 and 8 else false end),
  context jsonb not null default '{}'::jsonb check (jsonb_typeof(context) = 'object' and pg_column_size(context) <= 8192),
  status text not null default 'open' check (status in ('open', 'in_progress', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (couple_id, trigger_key),
  check (char_length(trigger_key) between 1 and 180)
);
create index aura_conversations_couple_created_idx on public.aura_conversations (couple_id, created_at desc);
create index aura_conversations_status_idx on public.aura_conversations (couple_id, status, created_at desc);

create table public.aura_conversation_participants (
  conversation_id uuid not null references public.aura_conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  current_step integer not null default 0 check (current_step between 0 and 7),
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object' and pg_column_size(answers) <= 65536),
  agreement text not null default '' check (char_length(agreement) <= 600),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index aura_conversation_participants_user_idx on public.aura_conversation_participants (user_id, updated_at desc);

create or replace function public.ring_aura_conversation_participant()
returns trigger language plpgsql security definer set search_path = '' as $
declare
  conversation_uuid uuid;
  cid uuid;
begin
  if tg_op = 'DELETE' then conversation_uuid := old.conversation_id;
  else conversation_uuid := new.conversation_id;
  end if;
  select c.couple_id into cid from public.aura_conversations c where c.id = conversation_uuid;
  if cid is not null then
    perform realtime.send('{}'::jsonb, 'changed', 'couple:' || cid::text, true);
  end if;
  return null;
end;
$;
create trigger ring_aura_conversation_participant
after insert or update or delete on public.aura_conversation_participants
for each row execute function public.ring_aura_conversation_participant();

alter table public.notifications
  add column related_entity_id uuid,
  add column related_entity_type text;
alter table public.notifications
  add constraint notifications_related_entity_type_check
  check (related_entity_type is null or related_entity_type in ('aura_conversation'));
alter table public.notifications
  add constraint notifications_aura_conversation_fkey
  foreign key (related_entity_id) references public.aura_conversations(id) on delete set null;
create index notifications_related_entity_idx on public.notifications (related_entity_type, related_entity_id)
  where related_entity_id is not null;

grant select on public.aura_conversations, public.aura_conversation_participants to authenticated;
grant all on public.aura_conversations, public.aura_conversation_participants to service_role;
alter table public.aura_conversations enable row level security;
alter table public.aura_conversation_participants enable row level security;

create policy "members read permitted aura conversations"
on public.aura_conversations for select to authenticated
using (
  couple_id = (select public.my_couple_id())
  and (audience = 'couple' or created_by = (select auth.uid()))
);

create policy "read own or completed partner aura response"
on public.aura_conversation_participants for select to authenticated
using (
  user_id = (select auth.uid())
  or (
    completed_at is not null
    and exists (
      select 1
      from public.aura_conversations c
      where c.id = aura_conversation_participants.conversation_id
        and c.audience = 'couple'
        and c.couple_id = (select public.my_couple_id())
    )
  )
);

create or replace function public.create_aura_conversation(
  p_trigger_key text,
  p_audience text,
  p_title text,
  p_message text,
  p_topic text,
  p_prompts jsonb,
  p_context jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  cid uuid;
  conversation_id uuid;
  member_count integer;
begin
  if uid is null then raise exception 'Não autenticado'; end if;
  if p_audience not in ('couple', 'individual') then raise exception 'Público da conversa inválido'; end if;
  if p_trigger_key is null or char_length(p_trigger_key) not between 1 and 180 then raise exception 'Chave de evento inválida'; end if;
  if p_title is null or char_length(p_title) not between 1 and 120 then raise exception 'Título inválido'; end if;
  if p_message is null or char_length(p_message) not between 1 and 600 then raise exception 'Mensagem inválida'; end if;
  if p_topic is null or char_length(p_topic) not between 1 and 80 then raise exception 'Tema inválido'; end if;
  if p_prompts is null or jsonb_typeof(p_prompts) is distinct from 'array' then raise exception 'Roteiro de conversa inválido'; end if;
  if jsonb_array_length(p_prompts) not between 2 and 8 then raise exception 'Roteiro de conversa inválido'; end if;
  if exists (select 1 from jsonb_array_elements(p_prompts) as prompt_item(value) where jsonb_typeof(prompt_item.value) <> 'string' or char_length(prompt_item.value #>> '{}') > 300) then raise exception 'Cada pergunta deve ser um texto curto'; end if;
  if jsonb_typeof(coalesce(p_context, '{}'::jsonb)) <> 'object' or pg_column_size(coalesce(p_context, '{}'::jsonb)) > 8192 then raise exception 'Contexto inválido'; end if;
  if exists (select 1 from public.aura_conversations c where c.created_by = uid and c.created_at > now() - interval '1 day' group by c.created_by having count(*) >= 20) then raise exception 'Limite diário de conversas da Aura atingido'; end if;

  select cm.couple_id into cid
  from public.couple_members cm
  where cm.user_id = uid;
  if cid is null then raise exception 'Casal não conectado'; end if;

  select count(*) into member_count from public.couple_members cm where cm.couple_id = cid;
  if p_audience = 'couple' and member_count <> 2 then raise exception 'A conversa compartilhada exige os dois parceiros conectados'; end if;

  insert into public.aura_conversations (
    couple_id, trigger_key, audience, created_by, title, message, topic, prompts, context
  ) values (
    cid, p_trigger_key, p_audience, uid, p_title, p_message, p_topic, p_prompts, coalesce(p_context, '{}'::jsonb)
  )
  on conflict (couple_id, trigger_key) do nothing
  returning id into conversation_id;

  if conversation_id is null then
    select c.id into conversation_id
    from public.aura_conversations c
    where c.couple_id = cid and c.trigger_key = p_trigger_key;
    return conversation_id;
  end if;

  if p_audience = 'couple' then
    insert into public.aura_conversation_participants (conversation_id, user_id)
    select conversation_id, cm.user_id
    from public.couple_members cm
    where cm.couple_id = cid;
  else
    insert into public.aura_conversation_participants (conversation_id, user_id)
    values (conversation_id, uid);
  end if;

  insert into public.notifications (
    couple_id, recipient_id, sender_id, type, title, message, related_entity_id, related_entity_type
  )
  select
    cid, cm.user_id, null, 'aura_conversation', p_title, p_message, conversation_id, 'aura_conversation'
  from public.couple_members cm
  join public.profiles profile on profile.id = cm.user_id
  where cm.couple_id = cid
    and profile.notify_enabled
    and (p_audience = 'couple' or cm.user_id = uid);

  return conversation_id;
end;
$$;

create or replace function public.save_aura_conversation_progress(
  p_conversation_id uuid,
  p_current_step integer,
  p_answers jsonb,
  p_agreement text default '',
  p_completed boolean default false
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  conversation public.aura_conversations%rowtype;
  participant_count integer;
  completed_count integer;
begin
  if uid is null then raise exception 'Não autenticado'; end if;
  if p_current_step is null or p_current_step not between 0 and 7 then raise exception 'Etapa inválida'; end if;
  if jsonb_typeof(coalesce(p_answers, '{}'::jsonb)) <> 'object' or pg_column_size(coalesce(p_answers, '{}'::jsonb)) > 65536 then raise exception 'Respostas inválidas'; end if;
  if exists (select 1 from jsonb_each(coalesce(p_answers, '{}'::jsonb)) as answer_item(key, value) where jsonb_typeof(answer_item.value) <> 'string' or char_length(answer_item.value #>> '{}') > 1200) then raise exception 'Cada resposta deve ser um texto de até 1.200 caracteres'; end if;
  if char_length(coalesce(p_agreement, '')) > 600 then raise exception 'Combinado muito longo'; end if;

  select c.* into conversation
  from public.aura_conversations c
  join public.aura_conversation_participants p on p.conversation_id = c.id
  where c.id = p_conversation_id and p.user_id = uid;

  if conversation.id is null then raise exception 'Conversa não encontrada'; end if;
  if conversation.status = 'completed' then raise exception 'Esta conversa já foi concluída'; end if;
  if p_completed and p_current_step <> jsonb_array_length(conversation.prompts) - 1 then raise exception 'Conclua todas as etapas antes de finalizar'; end if;
  if p_completed and exists (
    select 1
    from generate_series(0, jsonb_array_length(conversation.prompts) - 1) as steps(step_index)
    where char_length(trim(coalesce(p_answers ->> steps.step_index::text, ''))) < 2
  ) then raise exception 'Responda a todas as etapas antes de concluir'; end if;

  update public.aura_conversation_participants
  set current_step = p_current_step,
      answers = coalesce(p_answers, '{}'::jsonb),
      agreement = coalesce(p_agreement, ''),
      completed_at = case when p_completed then now() else null end,
      updated_at = now()
  where conversation_id = p_conversation_id and user_id = uid;

  select count(*), count(*) filter (where p.completed_at is not null)
  into participant_count, completed_count
  from public.aura_conversation_participants p
  where p.conversation_id = p_conversation_id;

  update public.aura_conversations
  set status = case when completed_count = participant_count then 'completed' else 'in_progress' end,
      completed_at = case when completed_count = participant_count then now() else null end,
      updated_at = now()
  where id = p_conversation_id;
end;
$$;

revoke all on function public.create_aura_conversation(text,text,text,text,text,jsonb,jsonb) from public, anon;
revoke all on function public.save_aura_conversation_progress(uuid,integer,jsonb,text,boolean) from public, anon;
grant execute on function public.create_aura_conversation(text,text,text,text,text,jsonb,jsonb) to authenticated, service_role;
grant execute on function public.save_aura_conversation_progress(uuid,integer,jsonb,text,boolean) to authenticated, service_role;

comment on table public.aura_conversations is 'Persisted Aura-guided conversations. Only participants can read a conversation.';
comment on table public.aura_conversation_participants is 'Private participant answers are visible to the partner only after that participant completes the guided conversation.';
