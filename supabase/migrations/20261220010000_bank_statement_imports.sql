alter table public.account_adjustments add column if not exists effective_date date not null default current_date;
update public.account_adjustments set effective_date = created_at::date;
alter table public.transactions add column if not exists statement_import_id uuid, add column if not exists statement_fingerprint text;
create unique index if not exists transactions_statement_fingerprint_uq on public.transactions(statement_fingerprint) where statement_fingerprint is not null;
create table public.bank_statement_imports (
 id uuid primary key default gen_random_uuid(),
 couple_id uuid not null references public.couples(id) on delete cascade,
 account_id uuid not null references public.bank_accounts(id) on delete restrict,
 user_id uuid not null default auth.uid() references public.profiles(id),
 bank_name text not null check (char_length(trim(bank_name)) between 1 and 60),
 statement_hash text not null check (statement_hash ~ '^[0-9a-f]{64}$'),
 period_start date not null, period_end date not null,
 closing_balance_cents bigint not null check (abs(closing_balance_cents) <= 100000000000),
 transaction_count integer not null default 0 check (transaction_count between 0 and 1000),
 created_at timestamptz not null default now(),
 check (period_start <= period_end),
 unique (account_id, statement_hash), unique (account_id, period_end)
);
alter table public.transactions add constraint transactions_statement_import_fkey foreign key (statement_import_id) references public.bank_statement_imports(id) on delete set null;
create index bank_statement_imports_couple_date_idx on public.bank_statement_imports(couple_id, period_end desc);
create index bank_statement_imports_account_date_idx on public.bank_statement_imports(account_id, period_end desc);
create index account_adjustments_effective_date_idx on public.account_adjustments(account_id, effective_date);
grant select, insert on public.bank_statement_imports to authenticated;
alter table public.bank_statement_imports enable row level security;
create policy "members read bank statement imports" on public.bank_statement_imports for select to authenticated using (couple_id = (select public.my_couple_id()));
create policy "members insert bank statement imports" on public.bank_statement_imports for insert to authenticated with check (
 couple_id = (select public.my_couple_id()) and user_id = (select auth.uid())
 and exists (select 1 from public.bank_accounts a where a.id = bank_statement_imports.account_id and a.couple_id = bank_statement_imports.couple_id and a.archived_at is null)
);
create or replace function public.import_bank_statement(
 p_account_id uuid,p_bank_name text,p_statement_hash text,p_period_start date,p_period_end date,p_closing_balance_cents bigint,p_transactions jsonb
) returns jsonb language plpgsql volatile security invoker set search_path=public,pg_temp as $$
declare
 uid uuid:=auth.uid(); cid uuid:=public.my_couple_id(); acc public.bank_accounts%rowtype; iid uuid; latest date; item jsonb;
 v_date date; v_amount bigint; v_type text; v_category text; v_desc text; v_fp text;
 inserted_count integer:=0; skipped_count integer:=0; balance_cents bigint; delta_cents bigint;
begin
 if uid is null or cid is null then raise exception 'Sessão do casal não encontrada'; end if;
 if p_period_start is null or p_period_end is null or p_period_start>p_period_end or p_period_end>current_date then raise exception 'Período inválido ou posterior à data atual'; end if;
 if p_statement_hash is null or p_statement_hash !~ '^[0-9a-f]{64}$' or p_bank_name is null or char_length(trim(p_bank_name)) not between 1 and 60 then raise exception 'Identificação do extrato inválida'; end if;
 if p_closing_balance_cents is null or abs(p_closing_balance_cents)>100000000000 or p_transactions is null or jsonb_typeof(p_transactions)<>'array' or jsonb_array_length(p_transactions)>1000 then raise exception 'Dados do extrato inválidos'; end if;
 select * into acc from public.bank_accounts where id=p_account_id and couple_id=cid and archived_at is null for update;
 if acc.id is null then raise exception 'Conta bancária não encontrada ou arquivada'; end if;
 select id into iid from public.bank_statement_imports where account_id=p_account_id and statement_hash=p_statement_hash;
 if iid is not null then return jsonb_build_object('already_imported',true,'import_id',iid,'imported_count',0,'skipped_count',0,'adjustment_cents',0); end if;
 select max(period_end) into latest from public.bank_statement_imports where account_id=p_account_id;
 if latest is not null and p_period_end<=latest then raise exception 'Já existe conciliação nesta data ou em data posterior. Importe os extratos em ordem cronológica.'; end if;
 insert into public.bank_statement_imports(couple_id,account_id,user_id,bank_name,statement_hash,period_start,period_end,closing_balance_cents,transaction_count)
 values(cid,p_account_id,uid,trim(p_bank_name),p_statement_hash,p_period_start,p_period_end,p_closing_balance_cents,jsonb_array_length(p_transactions)) returning id into iid;
 for item in select value from jsonb_array_elements(p_transactions) loop
  v_date:=(item->>'transaction_date')::date; v_amount:=(item->>'amount_cents')::bigint; v_type:=item->>'type'; v_category:=item->>'category_id'; v_desc:=trim(coalesce(item->>'description','')); v_fp:=item->>'fingerprint';
  if v_date is null or v_date<p_period_start or v_date>p_period_end then raise exception 'Movimentação fora do período'; end if;
  if v_amount is null or v_amount<=0 or v_amount>100000000000 then raise exception 'Valor inválido'; end if;
  if v_type not in ('income','expense') then raise exception 'Tipo inválido'; end if;
  if not exists(select 1 from public.categories c where c.id=v_category and c.type=v_type and (c.couple_id is null or c.couple_id=cid)) then raise exception 'Categoria inválida'; end if;
  if char_length(v_desc) not between 1 and 120 or v_fp is null or v_fp !~ '^[0-9a-f]{64}$' then raise exception 'Descrição ou identificador inválido'; end if;
  insert into public.transactions(couple_id,user_id,category_id,description,amount_cents,type,transaction_date,is_recurring,recurrence_type,paid,notes,account_id,statement_import_id,statement_fingerprint)
  values(cid,uid,v_category,v_desc,v_amount,v_type,v_date,false,null,true,'Importado de extrato bancário',p_account_id,iid,v_fp)
  on conflict(statement_fingerprint) where statement_fingerprint is not null do nothing;
  if found then inserted_count:=inserted_count+1; else skipped_count:=skipped_count+1; end if;
 end loop;
 select acc.initial_cents
  +coalesce((select sum(j.delta_cents) from public.account_adjustments j where j.account_id=p_account_id and j.effective_date<=p_period_end),0)
  +coalesce((select sum(case when t.type='income' then t.amount_cents else -t.amount_cents end) from public.transactions t where t.account_id=p_account_id and t.paid and t.transaction_date<=p_period_end),0)
  +coalesce((select sum(case when t.to_account_id=p_account_id then t.amount_cents else -t.amount_cents end) from public.account_transfers t where (t.from_account_id=p_account_id or t.to_account_id=p_account_id) and t.transfer_date<=p_period_end),0)
 into balance_cents;
 delta_cents:=p_closing_balance_cents-balance_cents;
 if delta_cents<>0 then insert into public.account_adjustments(account_id,couple_id,user_id,delta_cents,reason,effective_date)
 values(p_account_id,cid,uid,delta_cents,'Conciliação de extrato '||trim(p_bank_name)||' até '||to_char(p_period_end,'DD/MM/YYYY'),p_period_end); end if;
 return jsonb_build_object('already_imported',false,'import_id',iid,'imported_count',inserted_count,'skipped_count',skipped_count,'adjustment_cents',delta_cents,'closing_balance_cents',p_closing_balance_cents);
end; $$;
revoke all on function public.import_bank_statement(uuid,text,text,date,date,bigint,jsonb) from public,anon;
grant execute on function public.import_bank_statement(uuid,text,text,date,date,bigint,jsonb) to authenticated;
