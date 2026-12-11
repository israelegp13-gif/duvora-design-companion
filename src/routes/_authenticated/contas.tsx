import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeftRight, ChevronLeft, Plus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/app/PageHeader";
import { PersonAvatar } from "@/components/app/Avatar";
import { Confirm } from "@/components/app/Confirm";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { firstName, useAccounts, useCouple, useTransactions, type AccountKind, type BankAccount } from "@/lib/data";
import { accountBalance, brl, maskMoney, parseMoney, todayISO } from "@/lib/finance";

export const Route = createFileRoute("/_authenticated/contas")({
  head: () => ({ meta: [{ title: "Contas bancárias — Duvora" }, { name: "description", content: "Saldos das contas do casal." }, { property: "og:title", content: "Contas bancárias — Duvora" }, { property: "og:description", content: "Saldos das contas do casal." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: AccountsPage,
});

const BANKS = ["Nubank", "Itaú", "Bradesco", "Banco do Brasil", "Caixa", "Santander", "Inter", "C6 Bank", "PicPay", "Mercado Pago", "Outro"];
const KINDS: Record<AccountKind, string> = { checking: "Corrente", savings: "Poupança", wallet: "Carteira digital/outro" };
const field = "min-h-12 w-full rounded-2xl bg-card px-4 text-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40";
const lbl = "flex flex-col gap-1 text-sm font-semibold text-foreground";
const btn = "min-h-12 rounded-2xl bg-brand px-4 text-base font-bold text-primary-foreground transition-transform active:scale-[0.98] disabled:opacity-60 motion-reduce:transition-none";
// Signed money mask: a leading "-" allows negative balances (e.g. overdraft).
const signed = (v: string) => { const neg = v.trim().startsWith("-"); const m = maskMoney(v); return neg && m ? "-" + m : m; };
const parseSigned = (v: string) => { const neg = v.trim().startsWith("-"); const c = parseMoney(v.replace("-", "")) ?? (v.replace(/\D/g, "") ? 0 : null); return c == null ? null : neg ? -c : c; };

type Sheet = { kind: "new" } | { kind: "edit"; acc: BankAccount; balance: number } | { kind: "transfer" } | null;

function AccountsPage() {
  const { data: couple } = useCouple();
  const { data: txs = [] } = useTransactions(couple?.coupleId);
  const { data, isPending, error } = useAccounts(couple?.coupleId);
  const [sheet, setSheet] = useState<Sheet>(null);
  const today = todayISO();
  const accounts = data?.accounts ?? [];
  const bal = (a: BankAccount) => accountBalance(a, txs, data?.adjustments ?? [], data?.transfers ?? [], today);
  const active = accounts.filter((a) => !a.archived_at);
  const total = active.reduce((s, a) => s + bal(a), 0);
  const ownerLabel = (id: string | null) => (id == null ? "Compartilhada" : id === couple?.userId ? "Você" : id === couple?.partner?.id ? firstName(couple.partner) : "Ex-parceiro");
  const ownerProfile = (id: string | null) => (id === couple?.userId ? couple?.me : id === couple?.partner?.id ? couple?.partner : null);
  const nameOfAcc = (id: string) => { const a = accounts.find((x) => x.id === id); return a ? `${a.bank} · ${a.name}` : "Conta"; };

  const card = (a: BankAccount) => {
    const p = ownerProfile(a.owner_id);
    return (
      <li key={a.id}>
        <button type="button" onClick={() => setSheet({ kind: "edit", acc: a, balance: bal(a) })} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-3xl bg-card p-4 text-left transition-transform active:scale-[0.99] motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40">
          <span className="min-w-0">
            <span className="block truncate font-semibold text-foreground">{a.bank} · {a.name}</span>
            <span className="mt-1 flex items-center gap-1.5 text-[13px] text-muted-foreground">
              {a.owner_id ? <PersonAvatar name={p?.name} url={p?.avatar_url} size={18} /> : null}
              <span className="truncate">{ownerLabel(a.owner_id)} · {KINDS[a.kind]}{a.archived_at ? " · Arquivada" : ""}</span>
            </span>
          </span>
          <span className={`shrink-0 font-serif text-xl ${bal(a) < 0 ? "text-expense-fg" : "text-brand"}`}>{brl(bal(a))}</span>
        </button>
      </li>
    );
  };

  return (
    <main className="mx-auto min-h-dvh max-w-[480px] bg-cream pb-40">
      <PageHeader eyebrow="CONTAS" title={brl(total)}>
        <span className="text-sm text-brand-soft">Saldo total das contas ativas</span>
      </PageHeader>
      <div className="flex items-center justify-between px-5 pt-4">
        <Link to="/configuracoes" className="flex min-h-11 items-center gap-1 text-sm font-semibold text-brand"><ChevronLeft className="size-4" aria-hidden="true" />Configurações</Link>
        {active.length >= 2 && (
          <button type="button" onClick={() => setSheet({ kind: "transfer" })} className="flex min-h-11 items-center gap-1.5 rounded-full bg-card px-4 text-sm font-semibold text-brand"><ArrowLeftRight className="size-4" aria-hidden="true" />Transferir</button>
        )}
      </div>
      {isPending ? <p className="px-6 py-8 text-center text-muted-foreground">Carregando contas...</p>
        : error ? <p role="alert" className="px-6 py-8 text-center text-expense-fg">Não foi possível carregar as contas.</p>
        : accounts.length === 0 ? <p className="mx-5 mt-4 rounded-3xl bg-card p-6 text-center text-muted-foreground">Nenhuma conta ainda. Toque em + para cadastrar a primeira.</p>
        : (
          <>
            <ul className="mt-3 flex flex-col gap-2.5 px-5">{active.map(card)}</ul>
            {accounts.some((a) => a.archived_at) && (<><h2 className="px-6 pt-5 pb-2 text-[13px] font-semibold tracking-[2px] text-muted-foreground">ARQUIVADAS</h2><ul className="flex flex-col gap-2.5 px-5 opacity-70">{accounts.filter((a) => a.archived_at).map(card)}</ul></>)}
            {(data?.transfers.length ?? 0) > 0 && (
              <>
                <h2 className="px-6 pt-5 pb-2 text-[13px] font-semibold tracking-[2px] text-muted-foreground">TRANSFERÊNCIAS</h2>
                <ul className="mx-5 divide-y divide-track rounded-3xl bg-card">
                  {data?.transfers.slice(0, 20).map((t) => (
                    <li key={t.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 text-sm">
                      <span className="min-w-0"><span className="block truncate text-foreground">{nameOfAcc(t.from_account_id)} → {nameOfAcc(t.to_account_id)}</span><span className="block truncate text-muted-foreground">{t.transfer_date.split("-").reverse().join("/")}{t.description ? " · " + t.description : ""}</span></span>
                      <span className="flex shrink-0 items-center gap-2 font-semibold text-foreground">{brl(t.amount_cents)}
                        <Confirm trigger={<button type="button" aria-label="Excluir transferência" className="text-xs text-expense-fg underline">Excluir</button>} title="Excluir transferência?" description="Os saldos das duas contas voltam ao valor anterior." action="Excluir" onConfirm={async () => { const { error: e } = await supabase.from("account_transfers").delete().eq("id", t.id); if (e) toast.error("Não foi possível excluir."); else toast.success("Transferência excluída"); }} />
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      <div className="pointer-events-none fixed inset-x-0 z-50 mx-auto w-full max-w-[480px] px-4" style={{ bottom: "calc(72px + env(safe-area-inset-bottom))" }}>
        <button type="button" aria-label="Nova conta" title="Nova conta" aria-haspopup="dialog" onClick={() => setSheet({ kind: "new" })} className="pointer-events-auto ml-auto flex size-14 items-center justify-center rounded-full bg-brand-mint text-brand shadow-(--shadow-fab) transition-transform duration-150 active:scale-[0.96] motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50"><Plus className="size-6" aria-hidden="true" /></button>
      </div>
      <Sheet open={!!sheet} onOpenChange={(o) => !o && setSheet(null)}>
        <SheetContent side="bottom" className="max-h-[92dvh] overflow-y-auto rounded-t-3xl bg-cream">
          {sheet?.kind === "new" && <AccountForm onDone={() => setSheet(null)} />}
          {sheet?.kind === "edit" && <AccountForm acc={sheet.acc} balance={sheet.balance} onDone={() => setSheet(null)} />}
          {sheet?.kind === "transfer" && <TransferForm accounts={active} onDone={() => setSheet(null)} />}
        </SheetContent>
      </Sheet>
    </main>
  );
}

function AccountForm({ acc, balance, onDone }: { acc?: BankAccount; balance?: number; onDone: () => void }) {
  const { data: couple } = useCouple();
  const qc = useQueryClient();
  const known = acc && BANKS.includes(acc.bank) ? acc.bank : acc ? "Outro" : "Nubank";
  const [bank, setBank] = useState(known);
  const [other, setOther] = useState(acc && known === "Outro" ? acc.bank : "");
  const [name, setName] = useState(acc?.name ?? "");
  const [kind, setKind] = useState<AccountKind>(acc?.kind ?? "checking");
  const [owner, setOwner] = useState<string>(acc ? acc.owner_id ?? "" : couple?.userId ?? "");
  const [amount, setAmount] = useState(acc && balance != null ? signed(String(balance)) : "");
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: ["accounts"] });

  const save = async () => {
    if (busy || !couple) return;
    const bankName = (bank === "Outro" ? other : bank).trim();
    if (!bankName) return setErr("Informe o banco.");
    if (!name.trim() || name.trim().length > 60) return setErr("Informe um nome de até 60 caracteres.");
    const cents = parseSigned(amount || "0");
    if (cents == null || Math.abs(cents) > 100000000000) return setErr("Informe um saldo válido.");
    setBusy(true); setErr(null);
    const fields = { bank: bankName.slice(0, 60), name: name.trim(), kind, owner_id: owner || null };
    let e: unknown = null;
    if (!acc) {
      ({ error: e } = await supabase.from("bank_accounts").insert({ ...fields, couple_id: couple.coupleId, created_by: couple.userId, initial_cents: cents }));
    } else {
      ({ error: e } = await supabase.from("bank_accounts").update(fields).eq("id", acc.id));
      const delta = cents - (balance ?? 0);
      if (!e && delta !== 0) ({ error: e } = await supabase.from("account_adjustments").insert({ account_id: acc.id, couple_id: couple.coupleId, user_id: couple.userId, delta_cents: delta, reason: reason.trim().slice(0, 200) || "Ajuste de saldo" }));
    }
    setBusy(false);
    if (e) return setErr("Não foi possível salvar. Tente novamente.");
    await refresh(); toast.success(acc ? "Conta atualizada" : "Conta cadastrada"); onDone();
  };
  const archive = async (on: boolean): Promise<void> => {
    if (!acc) return;
    const { error: e } = await supabase.from("bank_accounts").update({ archived_at: on ? new Date().toISOString() : null }).eq("id", acc.id);
    if (e) {
      toast.error("Não foi possível alterar a conta.");
      return;
    }
    await refresh();
    toast.success(on ? "Conta arquivada" : "Conta reativada");
    onDone();
  };
  const remove = async (): Promise<void> => {
    if (!acc) return;
    const { error: e } = await supabase.from("bank_accounts").delete().eq("id", acc.id);
    if (e) {
      toast.error("Esta conta tem histórico e não pode ser excluída. Arquive-a.");
      return;
    }
    await refresh();
    toast.success("Conta excluída");
    onDone();
  };

  return (
    <div className="flex flex-col gap-4 px-1 pb-[env(safe-area-inset-bottom)]">
      <SheetHeader className="px-0"><SheetTitle className="font-serif text-2xl font-normal text-brand">{acc ? "Editar conta" : "Nova conta"}</SheetTitle><SheetDescription>Os dois veem todas as contas do casal.</SheetDescription></SheetHeader>
      <label className={lbl}>Banco<select value={bank} onChange={(e) => setBank(e.target.value)} className={field}>{BANKS.map((b) => <option key={b}>{b}</option>)}</select></label>
      {bank === "Outro" && <label className={lbl}>Nome do banco<input value={other} maxLength={60} onChange={(e) => setOther(e.target.value)} className={field} /></label>}
      <label className={lbl}>Nome ou apelido<input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Conta do dia a dia" className={field} /></label>
      <label className={lbl}>Tipo<select value={kind} onChange={(e) => setKind(e.target.value as AccountKind)} className={field}>{(Object.keys(KINDS) as AccountKind[]).map((k) => <option key={k} value={k}>{KINDS[k]}</option>)}</select></label>
      <label className={lbl}>Titular<select value={owner} onChange={(e) => setOwner(e.target.value)} className={field}>
        <option value={couple?.userId ?? ""}>Você</option>
        {couple?.partner && <option value={couple.partner.id}>{firstName(couple.partner)}</option>}
        {acc?.owner_id && acc.owner_id !== couple?.userId && acc.owner_id !== couple?.partner?.id && <option value={acc.owner_id}>Ex-parceiro</option>}
        <option value="">Compartilhada</option>
      </select></label>
      <label className={lbl}>{acc ? "Saldo atual (ajuste registrado no histórico)" : "Saldo inicial"}<input inputMode="numeric" value={amount} onChange={(e) => setAmount(signed(e.target.value))} placeholder="0,00" className={field} /></label>
      {acc && parseSigned(amount || "0") !== balance && <label className={lbl}>Motivo do ajuste<input value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: conferido com o extrato" className={field} /></label>}
      {err && <p role="alert" className="text-sm font-semibold text-expense-fg">{err}</p>}
      <button type="button" onClick={save} disabled={busy} className={btn}>{busy ? "Salvando..." : "Salvar"}</button>
      {acc && (
        <div className="flex gap-2">
          <button type="button" onClick={() => archive(!acc.archived_at)} className="min-h-11 flex-1 rounded-2xl bg-card text-sm font-semibold text-brand">{acc.archived_at ? "Reativar" : "Arquivar"}</button>
          <Confirm trigger={<button type="button" className="min-h-11 flex-1 rounded-2xl bg-card text-sm font-semibold text-expense-fg">Excluir</button>} title="Excluir conta?" description="Só contas sem movimentações, ajustes ou transferências podem ser excluídas." action="Excluir" onConfirm={remove} />
        </div>
      )}
    </div>
  );
}

function TransferForm({ accounts, onDone }: { accounts: BankAccount[]; onDone: () => void }) {
  const { data: couple } = useCouple();
  const qc = useQueryClient();
  const [from, setFrom] = useState(accounts[0]?.id ?? "");
  const [to, setTo] = useState(accounts[1]?.id ?? "");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [desc, setDesc] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (busy || !couple) return;
    if (from === to) return setErr("Escolha contas diferentes.");
    const cents = parseMoney(amount);
    if (cents == null) return setErr("Informe um valor maior que zero.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setErr("Informe uma data válida.");
    setBusy(true); setErr(null);
    const { error: e } = await supabase.from("account_transfers").insert({ couple_id: couple.coupleId, user_id: couple.userId, from_account_id: from, to_account_id: to, amount_cents: cents, transfer_date: date, description: desc.trim().slice(0, 120) });
    setBusy(false);
    if (e) return setErr("Não foi possível transferir. Tente novamente.");
    await qc.invalidateQueries({ queryKey: ["accounts"] }); toast.success("Transferência registrada"); onDone();
  };
  const opts = accounts.map((a) => <option key={a.id} value={a.id}>{a.bank} · {a.name}</option>);
  return (
    <div className="flex flex-col gap-4 px-1 pb-[env(safe-area-inset-bottom)]">
      <SheetHeader className="px-0"><SheetTitle className="font-serif text-2xl font-normal text-brand">Transferir entre contas</SheetTitle><SheetDescription>Não conta como receita nem despesa.</SheetDescription></SheetHeader>
      <label className={lbl}>De<select value={from} onChange={(e) => setFrom(e.target.value)} className={field}>{opts}</select></label>
      <label className={lbl}>Para<select value={to} onChange={(e) => setTo(e.target.value)} className={field}>{opts}</select></label>
      <label className={lbl}>Valor<input inputMode="numeric" value={amount} onChange={(e) => setAmount(maskMoney(e.target.value))} placeholder="0,00" className={field} /></label>
      <label className={lbl}>Data<input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={field} /></label>
      <label className={lbl}>Descrição<input value={desc} maxLength={120} onChange={(e) => setDesc(e.target.value)} className={field} /></label>
      {err && <p role="alert" className="text-sm font-semibold text-expense-fg">{err}</p>}
      <button type="button" onClick={save} disabled={busy} className={btn}>{busy ? "Salvando..." : "Transferir"}</button>
    </div>
  );
}
