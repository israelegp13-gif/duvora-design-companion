create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  owner_id uuid references auth.users(id) on delete cascade,
  scope text not null check (scope in ('couple', 'individual')),
  name text not null check (char_length(trim(name)) between 1 and 80),
  target_cents bigint not null check (target_cents > 0),
  current_cents bigint not null default 0 check (current_cents >= 0),
  icon text not null default 'sparkles',
  target_date date,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint goals_scope_owner_check check (
    (scope = 'couple' and owner_id is null) or
    (scope = 'individual' and owner_id = created_by)
  ),
  constraint goals_current_not_above_target check (current_cents <= target_cents)
);

create index if not exists goals_couple_scope_idx on public.goals (couple_id, scope, created_at desc);
create index if not exists goals_owner_idx on public.goals (owner_id, created_at desc);

create table if not exists public.goal_contributions (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.goals(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount_cents bigint not null check (amount_cents > 0),
  contribution_date date not null default current_date,
  note text check (note is null or char_length(note) <= 160),
  created_at timestamptz not null default now()
);

create index if not exists goal_contributions_goal_date_idx on public.goal_contributions (goal_id, contribution_date desc);

alter table public.goals enable row level security;
alter table public.goal_contributions enable row level security;

drop policy if exists "Members can view accessible goals" on public.goals;
create policy "Members can view accessible goals" on public.goals
for select to authenticated
using (
  exists (
    select 1 from public.couple_members cm
    where cm.couple_id = goals.couple_id and cm.user_id = auth.uid()
  )
  and (goals.scope = 'couple' or goals.owner_id = auth.uid())
);

drop policy if exists "Members can create their goals" on public.goals;
create policy "Members can create their goals" on public.goals
for insert to authenticated
with check (
  created_by = auth.uid()
  and exists (
    select 1 from public.couple_members cm
    where cm.couple_id = goals.couple_id and cm.user_id = auth.uid()
  )
  and ((scope = 'couple' and owner_id is null) or (scope = 'individual' and owner_id = auth.uid()))
);

drop policy if exists "Owners can update accessible goals" on public.goals;
create policy "Owners can update accessible goals" on public.goals
for update to authenticated
using (
  exists (
    select 1 from public.couple_members cm
    where cm.couple_id = goals.couple_id and cm.user_id = auth.uid()
  )
  and (goals.scope = 'couple' or goals.owner_id = auth.uid())
)
with check (
  exists (
    select 1 from public.couple_members cm
    where cm.couple_id = goals.couple_id and cm.user_id = auth.uid()
  )
  and (goals.scope = 'couple' or goals.owner_id = auth.uid())
);

drop policy if exists "Owners can delete accessible goals" on public.goals;
create policy "Owners can delete accessible goals" on public.goals
for delete to authenticated
using (
  exists (
    select 1 from public.couple_members cm
    where cm.couple_id = goals.couple_id and cm.user_id = auth.uid()
  )
  and (goals.scope = 'couple' or goals.owner_id = auth.uid())
);

drop policy if exists "Members can view goal contributions" on public.goal_contributions;
create policy "Members can view goal contributions" on public.goal_contributions
for select to authenticated
using (
  exists (
    select 1 from public.goals g
    where g.id = goal_contributions.goal_id
      and exists (select 1 from public.couple_members cm where cm.couple_id = g.couple_id and cm.user_id = auth.uid())
      and (g.scope = 'couple' or g.owner_id = auth.uid())
  )
);

drop policy if exists "Members can add goal contributions" on public.goal_contributions;
create policy "Members can add goal contributions" on public.goal_contributions
for insert to authenticated
with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.goals g
    where g.id = goal_contributions.goal_id
      and exists (select 1 from public.couple_members cm where cm.couple_id = g.couple_id and cm.user_id = auth.uid())
      and (g.scope = 'couple' or g.owner_id = auth.uid())
  )
);

create or replace function public.contribute_to_goal(
  p_goal_id uuid,
  p_amount_cents bigint,
  p_note text default null,
  p_contribution_date date default current_date
)
returns public.goals
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_goal public.goals;
begin
  if p_amount_cents is null or p_amount_cents <= 0 then
    raise exception 'Informe um valor de aporte maior que zero';
  end if;
  select * into v_goal from public.goals where id = p_goal_id for update;
  if not found then
    raise exception 'Objetivo não encontrado';
  end if;
  if v_goal.current_cents + p_amount_cents > v_goal.target_cents then
    raise exception 'O aporte não pode ultrapassar o valor restante';
  end if;
  insert into public.goal_contributions(goal_id, user_id, amount_cents, note, contribution_date)
  values (p_goal_id, auth.uid(), p_amount_cents, nullif(trim(p_note), ''), coalesce(p_contribution_date, current_date));
  update public.goals
  set current_cents = current_cents + p_amount_cents,
      completed_at = case when current_cents + p_amount_cents >= target_cents then coalesce(completed_at, now()) else null end,
      updated_at = now()
  where id = p_goal_id
  returning * into v_goal;
  return v_goal;
end;
$$;

grant execute on function public.contribute_to_goal(uuid, bigint, text, date) to authenticated;
