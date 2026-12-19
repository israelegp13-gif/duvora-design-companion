-- Allow authenticated couple members to delete goals they are allowed to access.
-- Shared goals can be removed by either couple member; individual goals only by their owner.
grant delete on table public.goals to authenticated;

drop policy if exists "Members can delete accessible goals" on public.goals;
create policy "Members can delete accessible goals" on public.goals
for delete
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
);
