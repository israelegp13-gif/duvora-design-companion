ALTER TABLE public.transactions
  ADD COLUMN paid boolean NOT NULL DEFAULT false,
  ADD COLUMN notes text NOT NULL DEFAULT '',
  ADD COLUMN installment_group_id uuid,
  ADD COLUMN installment_number integer,
  ADD COLUMN installment_total integer;

UPDATE public.transactions SET paid = (transaction_date <= current_date);

ALTER TABLE public.transactions
  ADD CONSTRAINT transactions_notes_len CHECK (char_length(notes) <= 500),
  ADD CONSTRAINT transactions_installment_shape CHECK (
    (installment_group_id IS NULL AND installment_number IS NULL AND installment_total IS NULL)
    OR (installment_group_id IS NOT NULL AND installment_total BETWEEN 2 AND 60
        AND installment_number BETWEEN 1 AND installment_total AND is_recurring = false)
  );

CREATE INDEX transactions_installment_group_idx ON public.transactions (installment_group_id) WHERE installment_group_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.tx_notify()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
declare
  r record;
  actor uuid := coalesce(auth.uid(), coalesce(new.user_id, old.user_id));
  nm text;
  cat text;
  kind text;
begin
  if current_setting('duvora.allow_couple_transfer', true) = 'on' then
    return null;
  end if;

  if tg_op = 'DELETE' then r := old; else r := new; end if;
  -- One notification per installment purchase, sent with the first installment.
  if tg_op = 'INSERT' and r.installment_number is not null and r.installment_number > 1 then
    return null;
  end if;
  select coalesce(nullif(name,''),'Seu parceiro') into nm from public.profiles where id = actor;
  nm := coalesce(nm, 'Seu parceiro');
  select name into cat from public.categories where id = r.category_id;
  kind := case when r.type = 'expense' then 'uma despesa' else 'uma receita' end;

  if tg_op = 'INSERT' then
    if r.installment_total is not null then
      perform public.notify_partner(r.couple_id, actor, 'tx_created', 'Nova movimentação', nm || ' registrou ' || kind || ' parcelada em ' || r.installment_total || 'x em ' || cat || '.');
    else
      perform public.notify_partner(r.couple_id, actor, 'tx_created', 'Nova movimentação', nm || ' registrou ' || kind || ' de ' || public.fmt_brl(r.amount_cents) || ' em ' || cat || '.');
    end if;
  elsif tg_op = 'UPDATE' then
    perform public.notify_partner(r.couple_id, actor, 'tx_updated', 'Movimentação editada', nm || ' editou ' || kind || ' de ' || public.fmt_brl(r.amount_cents) || ' em ' || cat || '.');
  else
    perform public.notify_partner(r.couple_id, actor, 'tx_deleted', 'Movimentação excluída', nm || ' excluiu ' || kind || ' de ' || cat || '.');
  end if;
  return null;
end
$$;