-- Per-occurrence overrides for recurring transactions.
create table if not exists public.recurrence_occurrence_overrides (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  occurrence_date date not null,
  type text not null check (type in ('income','expense')),
  amount_cents bigint not null check (amount_cents > 0),
  description text not null default '',
  category_id text not null references public.categories(id),
  notes text not null default '',
  account_id uuid references public.bank_accounts(id) on delete set null,
  paid boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (transaction_id, occurrence_date)
);

alter table public.recurrence_occurrence_overrides enable row level security;

drop policy if exists "Couple members can view recurring occurrence overrides" on public.recurrence_occurrence_overrides;
create policy "Couple members can view recurring occurrence overrides"
on public.recurrence_occurrence_overrides for select to authenticated
using (exists (select 1 from public.couple_members cm where cm.couple_id = recurrence_occurrence_overrides.couple_id and cm.user_id = auth.uid()));

drop policy if exists "Couple members can manage recurring occurrence overrides" on public.recurrence_occurrence_overrides;
create policy "Couple members can manage recurring occurrence overrides"
on public.recurrence_occurrence_overrides for all to authenticated
using (exists (select 1 from public.couple_members cm where cm.couple_id = recurrence_occurrence_overrides.couple_id and cm.user_id = auth.uid()))
with check (
  exists (select 1 from public.couple_members cm where cm.couple_id = recurrence_occurrence_overrides.couple_id and cm.user_id = auth.uid())
  and exists (select 1 from public.transactions tx where tx.id = recurrence_occurrence_overrides.transaction_id and tx.couple_id = recurrence_occurrence_overrides.couple_id and tx.is_recurring = true and tx.recurrence_type is not null)
);

do $$
begin
  alter publication supabase_realtime add table public.recurrence_occurrence_overrides;
exception when duplicate_object then null; when undefined_object then null;
end $$;
