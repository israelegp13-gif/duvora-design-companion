-- One-off exceptions for recurring transaction occurrences.
-- The recurring transaction remains unchanged; each exception affects only one scheduled date.
create table if not exists public.recurrence_exceptions (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  occurrence_date date not null,
  action text not null check (action in ('skip', 'move')),
  moved_to_date date,
  created_at timestamptz not null default now(),
  constraint recurrence_exceptions_move_date_check
    check ((action = 'skip' and moved_to_date is null) or (action = 'move' and moved_to_date is not null)),
  constraint recurrence_exceptions_transaction_occurrence_unique
    unique (transaction_id, occurrence_date)
);

create index if not exists recurrence_exceptions_couple_idx
  on public.recurrence_exceptions (couple_id, occurrence_date);

alter table public.recurrence_exceptions enable row level security;

drop policy if exists "Couple members can view recurrence exceptions" on public.recurrence_exceptions;
create policy "Couple members can view recurrence exceptions"
  on public.recurrence_exceptions for select to authenticated
  using (exists (
    select 1 from public.couple_members cm
    where cm.couple_id = recurrence_exceptions.couple_id and cm.user_id = auth.uid()
  ));

drop policy if exists "Couple members can add recurrence exceptions" on public.recurrence_exceptions;
create policy "Couple members can add recurrence exceptions"
  on public.recurrence_exceptions for insert to authenticated
  with check (
    exists (
      select 1 from public.couple_members cm
      where cm.couple_id = recurrence_exceptions.couple_id and cm.user_id = auth.uid()
    )
    and exists (
      select 1 from public.transactions tx
      where tx.id = recurrence_exceptions.transaction_id
        and tx.couple_id = recurrence_exceptions.couple_id
        and tx.is_recurring = true
        and tx.recurrence_type is not null
    )
  );

drop policy if exists "Couple members can update recurrence exceptions" on public.recurrence_exceptions;
create policy "Couple members can update recurrence exceptions"
  on public.recurrence_exceptions for update to authenticated
  using (exists (
    select 1 from public.couple_members cm
    where cm.couple_id = recurrence_exceptions.couple_id and cm.user_id = auth.uid()
  ))
  with check (
    exists (
      select 1 from public.couple_members cm
      where cm.couple_id = recurrence_exceptions.couple_id and cm.user_id = auth.uid()
    )
    and exists (
      select 1 from public.transactions tx
      where tx.id = recurrence_exceptions.transaction_id
        and tx.couple_id = recurrence_exceptions.couple_id
        and tx.is_recurring = true
        and tx.recurrence_type is not null
    )
  );

drop policy if exists "Couple members can delete recurrence exceptions" on public.recurrence_exceptions;
create policy "Couple members can delete recurrence exceptions"
  on public.recurrence_exceptions for delete to authenticated
  using (exists (
    select 1 from public.couple_members cm
    where cm.couple_id = recurrence_exceptions.couple_id and cm.user_id = auth.uid()
  ));

-- Keep both partners' screens in sync when an occurrence exception changes.
do $$
begin
  alter publication supabase_realtime add table public.recurrence_exceptions;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
