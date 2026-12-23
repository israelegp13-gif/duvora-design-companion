alter table public.goal_contributions
  add column if not exists couple_id uuid references public.couples(id) on delete cascade,
  add column if not exists account_id uuid references public.bank_accounts(id) on delete restrict;

update public.goal_contributions gc
set couple_id = g.couple_id
from public.goals g
where g.id = gc.goal_id
  and gc.couple_id is null;

alter table public.goal_contributions
  alter column couple_id set not null;

create index if not exists goal_contributions_account_date_idx
  on public.goal_contributions (couple_id, account_id, contribution_date desc)
  where account_id is not null;

revoke all on function public.create_goal_with_initial_contribution(text, bigint, bigint, text, text, date, uuid) from public, anon;
revoke all on function public.contribute_to_goal(uuid, uuid, bigint, text, date) from public, anon;
revoke all on function public.create_account_transfer(uuid, uuid, bigint, text) from public, anon;

grant execute on function public.create_goal_with_initial_contribution(text, bigint, bigint, text, text, date, uuid) to authenticated;
grant execute on function public.contribute_to_goal(uuid, uuid, bigint, text, date) to authenticated;
grant execute on function public.create_account_transfer(uuid, uuid, bigint, text) to authenticated;