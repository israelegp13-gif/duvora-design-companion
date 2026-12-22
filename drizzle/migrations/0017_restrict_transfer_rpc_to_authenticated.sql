revoke execute on function public.create_account_transfer(uuid, uuid, bigint, text) from anon;
revoke all on function public.create_account_transfer(uuid, uuid, bigint, text) from public;
grant execute on function public.create_account_transfer(uuid, uuid, bigint, text) to authenticated;