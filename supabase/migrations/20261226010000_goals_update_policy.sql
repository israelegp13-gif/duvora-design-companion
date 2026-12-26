-- Allow couple members to edit shared goals and owners to edit individual goals.
-- Keep row-level security aligned with the existing read/delete access rules.
grant update on table public.goals to authenticated;

drop policy if exists "Members can update accessible goals" on public.goals;
create policy "Members can update accessible goals" on public.goals
for update
to authenticated
using (
  exists (
    select 1
    from public.couple_members cm
    where cm.couple_id = goals.couple_id
      and cm.user_id = auth.uid()
  )
  and (
    goals.scope = 'couple'
    or goals.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.couple_members cm
    where cm.couple_id = goals.couple_id
      and cm.user_id = auth.uid()
  )
  and (
    (goals.scope = 'couple' and goals.owner_id is null)
    or (goals.scope = 'individual' and goals.owner_id = goals.created_by)
  )
);
