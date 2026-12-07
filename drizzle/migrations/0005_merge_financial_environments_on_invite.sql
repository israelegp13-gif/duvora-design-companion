-- Preserve the invitee's financial history when joining an existing couple.
-- This migration is intentionally additive: it replaces RPC/trigger functions only.
-- No transaction rows are deleted; their original user_id values are retained.

create or replace function public.tx_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if (select type from public.categories where id = new.category_id) <> new.type then
    raise exception 'Categoria incompatível com o tipo';
  end if;

  if tg_op = 'UPDATE' then
    -- A couple_id transfer is allowed only inside accept_invitation().
    -- Ordinary client updates remain pinned to the original owner/environment.
    if current_setting('duvora.allow_couple_transfer', true) is distinct from 'on' then
      new.couple_id := old.couple_id;
    end if;
    new.user_id := old.user_id;
    new.created_at := old.created_at;
  end if;

  new.updated_at := now();
  return new;
end
$$;

-- Do not emit one "edited transaction" notification per historical row
-- while the invite acceptance RPC is moving the invitee's transactions.
create or replace function public.tx_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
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
  select coalesce(nullif(name,''),'Seu parceiro') into nm from public.profiles where id = actor;
  nm := coalesce(nm, 'Seu parceiro');
  select name into cat from public.categories where id = r.category_id;
  kind := case when r.type = 'expense' then 'uma despesa' else 'uma receita' end;

  if tg_op = 'INSERT' then
    perform public.notify_partner(r.couple_id, actor, 'tx_created', 'Nova movimentação', nm || ' registrou ' || kind || ' de ' || public.fmt_brl(r.amount_cents) || ' em ' || cat || '.');
  elsif tg_op = 'UPDATE' then
    perform public.notify_partner(r.couple_id, actor, 'tx_updated', 'Movimentação editada', nm || ' editou ' || kind || ' de ' || public.fmt_brl(r.amount_cents) || ' em ' || cat || '.');
  else
    perform public.notify_partner(r.couple_id, actor, 'tx_deleted', 'Movimentação excluída', nm || ' excluiu ' || kind || ' de ' || cat || '.');
  end if;
  return null;
end
$$;
create or replace function public.accept_invitation(_code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  inv public.invitations;
  mine uuid;
  nm text;
  member_count integer;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select *
    into inv
    from public.invitations
   where invitation_code = upper(trim(_code))
   for update;

  if inv.id is null then
    raise exception 'Convite não encontrado';
  end if;
  if inv.status <> 'pending' then
    raise exception 'Este convite já foi usado';
  end if;
  if inv.expires_at <= now() then
    raise exception 'Convite expirado';
  end if;
  if inv.created_by = auth.uid() then
    raise exception 'Você não pode aceitar o próprio convite';
  end if;

  -- Lock the destination environment and ensure the inviter still belongs to it.
  perform 1
    from public.couples
   where id = inv.couple_id
   for update;

  if not exists (
    select 1
      from public.couple_members
     where couple_id = inv.couple_id
       and user_id = inv.created_by
  ) then
    raise exception 'O ambiente de quem enviou o convite não está mais disponível';
  end if;

  select count(*)
    into member_count
    from public.couple_members
   where couple_id = inv.couple_id;

  if member_count >= 2 then
    raise exception 'Este ambiente já está completo';
  end if;

  select couple_id
    into mine
    from public.couple_members
   where user_id = auth.uid();

  if mine = inv.couple_id then
    raise exception 'Você já faz parte deste ambiente';
  end if;

  if mine is not null then
    -- Never move a user out of an environment that already has another member.
    perform 1
      from public.couples
     where id = mine
     for update;

    select count(*)
      into member_count
      from public.couple_members
     where couple_id = mine;

    if member_count > 1 then
      raise exception 'Você já está conectado a outra pessoa. Desconecte-se antes de aceitar um novo convite.';
    end if;

    -- Preserve category limits. When both environments have a limit for the
    -- same category, keep the higher value rather than silently lowering it.
    insert into public.category_limits as existing (couple_id, category_id, limit_cents, updated_by)
    select inv.couple_id, category_id, limit_cents, updated_by
      from public.category_limits
     where couple_id = mine
    on conflict (couple_id, category_id)
    do update
       set limit_cents = greatest(existing.limit_cents, excluded.limit_cents),
           updated_by = coalesce(excluded.updated_by, existing.updated_by),
           updated_at = now();

    -- Transfer every existing transaction without changing its original author.
    perform set_config('duvora.allow_couple_transfer', 'on', true);

    update public.transactions
       set couple_id = inv.couple_id
     where couple_id = mine;

    perform set_config('duvora.allow_couple_transfer', 'off', true);

    -- Keep the invitee's notification history in their new shared environment.
    update public.notifications
       set couple_id = inv.couple_id
     where couple_id = mine;

    -- Remove only the now-empty personal environment. Its transactions and
    -- category limits have already been transferred above.
    delete from public.couple_members
     where couple_id = mine
       and user_id = auth.uid();

    delete from public.couples
     where id = mine;
  end if;

  insert into public.couple_members (couple_id, user_id)
  values (inv.couple_id, auth.uid());

  update public.invitations
     set status = 'accepted',
         accepted_at = now(),
         accepted_by = auth.uid()
   where id = inv.id;

  update public.invitations
     set status = 'revoked'
   where couple_id = inv.couple_id
     and status = 'pending'
     and id <> inv.id;

  select coalesce(nullif(name, ''), 'Seu parceiro')
    into nm
    from public.profiles
   where id = auth.uid();

  perform public.notify_partner(
    inv.couple_id,
    auth.uid(),
    'invite_accepted',
    'Convite aceito',
    coalesce(nm, 'Seu parceiro') || ' aceitou seu convite. Agora vocês compartilham as finanças.'
  );

  return inv.couple_id;
end
$$;

revoke execute on function public.accept_invitation(text) from public, anon;
grant execute on function public.accept_invitation(text) to authenticated;
