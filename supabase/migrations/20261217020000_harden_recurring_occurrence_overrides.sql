-- Tighten access to per-occurrence overrides and validate related records.
alter table public.recurrence_occurrence_overrides enable row level security;

revoke all on table public.recurrence_occurrence_overrides from anon, authenticated;
grant select, insert, update, delete on table public.recurrence_occurrence_overrides to authenticated;

drop policy if exists "Couple members can view recurring occurrence overrides" on public.recurrence_occurrence_overrides;
drop policy if exists "Couple members can manage recurring occurrence overrides" on public.recurrence_occurrence_overrides;

create policy "Couple members can view recurring occurrence overrides"
on public.recurrence_occurrence_overrides for select to authenticated
using (
  exists (
    select 1 from public.couple_members cm
    where cm.couple_id = recurrence_occurrence_overrides.couple_id
      and cm.user_id = (select auth.uid())
  )
);

create policy "Couple members can insert recurring occurrence overrides"
on public.recurrence_occurrence_overrides for insert to authenticated
with check (
  exists (
    select 1 from public.couple_members cm
    where cm.couple_id = recurrence_occurrence_overrides.couple_id
      and cm.user_id = (select auth.uid())
  )
  and exists (
    select 1 from public.transactions tx
    where tx.id = recurrence_occurrence_overrides.transaction_id
      and tx.couple_id = recurrence_occurrence_overrides.couple_id
      and tx.is_recurring = true
      and tx.recurrence_type is not null
  )
  and exists (
    select 1 from public.categories c
    where c.id = recurrence_occurrence_overrides.category_id
      and (c.couple_id is null or c.couple_id = recurrence_occurrence_overrides.couple_id)
  )
  and (
    recurrence_occurrence_overrides.account_id is null
    or exists (
      select 1 from public.bank_accounts a
      where a.id = recurrence_occurrence_overrides.account_id
        and a.couple_id = recurrence_occurrence_overrides.couple_id
    )
  )
);

create policy "Couple members can update recurring occurrence overrides"
on public.recurrence_occurrence_overrides for update to authenticated
using (
  exists (
    select 1 from public.couple_members cm
    where cm.couple_id = recurrence_occurrence_overrides.couple_id
      and cm.user_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.couple_members cm
    where cm.couple_id = recurrence_occurrence_overrides.couple_id
      and cm.user_id = (select auth.uid())
  )
  and exists (
    select 1 from public.transactions tx
    where tx.id = recurrence_occurrence_overrides.transaction_id
      and tx.couple_id = recurrence_occurrence_overrides.couple_id
      and tx.is_recurring = true
      and tx.recurrence_type is not null
  )
  and exists (
    select 1 from public.categories c
    where c.id = recurrence_occurrence_overrides.category_id
      and (c.couple_id is null or c.couple_id = recurrence_occurrence_overrides.couple_id)
  )
  and (
    recurrence_occurrence_overrides.account_id is null
    or exists (
      select 1 from public.bank_accounts a
      where a.id = recurrence_occurrence_overrides.account_id
        and a.couple_id = recurrence_occurrence_overrides.couple_id
    )
  )
);

create policy "Couple members can delete recurring occurrence overrides"
on public.recurrence_occurrence_overrides for delete to authenticated
using (
  exists (
    select 1 from public.couple_members cm
    where cm.couple_id = recurrence_occurrence_overrides.couple_id
      and cm.user_id = (select auth.uid())
  )
);

create index if not exists recurrence_occurrence_overrides_couple_idx
  on public.recurrence_occurrence_overrides (couple_id);
