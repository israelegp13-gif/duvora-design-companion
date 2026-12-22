import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { ArrowLeftRight, ChevronLeft, Plus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/app/PageHeader";
import { PersonAvatar } from "@/components/app/Avatar";
import { Confirm } from "@/components/app/Confirm";
import { AccountForm, KINDS, btn, field, lbl } from "@/components/app/AccountForm";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { firstName, useAccounts, useCouple, useTransactions, type BankAccount } from "@/lib/data";
import { accountBalance, brl, maskMoney, parseMoney, todayISO } from "@/lib/finance";

export const Route = createFileRoute("/_authenticated/contas")({
  head: () => ({ meta: [{ title: "Contas bancárias — Duvora" }, { name: "description", content: "Saldos das contas do casal." }, { property: "og:title", content: "Contas bancárias — Duvora" }, { property: "og:description", content: "Saldos das contas do casal." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: AccountsPage,
});

type Sheet = { kind: "new" } | { kind: "edit"; acc: BankAccount; balance: number } | { kind: "transfer" } | null;

function AccountsPage() {
  const { data: couple } = useCouple();
  const { data: txs = [] } = useTransactions(couple?.coupleId);
  const { data, isPending, error } = useAccounts(couple?.coupleId);
  const [sheet, setSheet] = useState<Sheet>(null);
  const today = todayISO();
  const accounts = data?.accounts ?? [];
  const bal = (a: BankAccount) => accountBalance(a, txs, data?.adjustments ?? [], data?.transfers ?? [], today, data?.statements ?? []);
  const active = accounts.filter((a) => !a.archived_at);
  const total = active.reduce((s, a) => s + bal(a), 0);
  const ownerLabel = (id: string | null) => (id == null ? "Compartilhada" : id === couple?.userId ? "Você" : id === couple?.partner?.id ? firstName(couple.partner) : "Ex-parceiro");
  const ownerProfile = (id: string | null) => (id === couple?.userId ? couple?.me : id === couple?.partner?.id ? couple?.partner : null);
  const nameOfAcc = (id: string) => { const a = accounts.find((x) => x.id === id); return a ? a.bank : "Conta"; };

  const card = (a: BankAccount) => {
    const p = ownerProfile(a.owner_id);
    return (
      <li key={a.id}>
        <button type="button" onClick={() => setSheet({ kind: "edit", acc: a, balance: bal(a) })} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-3xl bg-card p-4 text-left transition-transform active:scale-[0.99] motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40">
          <span className="min-w-0">
            <span className="block truncate font-semibold text-foreground">{a.bank}</span>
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
    <main className="mx-auto min-h-dvh app-w bg-cream pb-40">
      <PageHeader eyebrow="CONTAS" title={brl(total)}>
        <span className="text-sm text-brand-soft lg:text-muted-foreground">Saldo total das contas ativas</span>
      </PageHeader>
      <div className="flex items-center justify-between px-5 pt-4 lg:justify-end lg:pt-0">
        <Link to="/configuracoes" className="flex min-h-11 items-center gap-1 text-sm font-semibold text-brand lg:hidden"><ChevronLeft className="size-4" aria-hidden="true" />Configurações</Link>
        {active.length >= 2 && (
          <button type="button" onClick={() => setSheet({ kind: "transfer" })} className="flex min-h-11 items-center gap-1.5 rounded-full bg-card px-4 text-sm font-semibold text-brand"><ArrowLeftRight className="size-4" aria-hidden="true" />Transferir</button>
        )}
      </div>
      {isPending ? <p className="px-6 py-8 text-center text-muted-foreground">Carregando contas...</p>
        : error ? <p role="alert" className="px-6 py-8 text-center text-expense-fg">Não foi possível carregar as contas.</p>
        : accounts.length === 0 ? <p className="mx-5 mt-4 rounded-3xl bg-card p-6 text-center text-muted-foreground">Nenhuma conta ainda. Toque em + para cadastrar a primeira.</p>
        : (
          <>
            <ul className="mt-3 flex flex-col gap-2.5 px-5 lg:grid lg:grid-cols-2 xl:grid-cols-3 dv-stagger">{active.map(card)}</ul>
            {accounts.some((a) => a.archived_at) && (<><h2 className="px-6 pt-5 pb-2 text-[13px] font-semibold tracking-[2px] text-muted-foreground">ARQUIVADAS</h2><ul className="flex flex-col gap-2.5 px-5 opacity-70 lg:grid lg:grid-cols-2">{accounts.filter((a) => a.archived_at).map(card)}</ul></>)}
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
      <div className="fab-wrap">
        <button type="button" aria-label="Nova conta" title="Nova conta" aria-haspopup="dialog" onClick={() => setSheet({ kind: "new" })} className="pointer-events-auto ml-auto flex size-14 items-center justify-center rounded-full bg-brand-mint text-brand shadow-(--shadow-fab) transition-transform duration-150 active:scale-[0.96] motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50"><Plus className="size-6" aria-hidden="true" /></button>
      </div>
      <Sheet open={!!sheet} onOpenChange={(o) => !o && setSheet(null)}>
        <SheetContent side="bottom" className="mx-auto max-h-[92dvh] max-w-[480px] overflow-y-auto rounded-t-3xl bg-cream">
          {sheet?.kind === "new" && <AccountForm onDone={() => setSheet(null)} />}
          {sheet?.kind === "edit" && <AccountForm acc={sheet.acc} balance={sheet.balance} onDone={() => setSheet(null)} />}
          {sheet?.kind === "transfer" && <TransferForm accounts={active} balances={Object.fromEntries(active.map((account) => [account.id, bal(account)]))} onDone={() => setSheet(null)} />}
        </SheetContent>
      </Sheet>
    </main>
  );
}

function TransferForm({ accounts, balances, onDone }: { accounts: BankAccount[]; balances: Record<string, number>; onDone: () => void }) {
  const qc = useQueryClient();
  const [from, setFrom] = useState(accounts[0]?.id ?? "");
  const [to, setTo] = useState(accounts[1]?.id ?? "");
  const [amount, setAmount] = useState("");
  const [desc, setDesc] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const save = async () => {
    if (busy || submitting.current) return;
    if (from === to) return setErr("Escolha contas diferentes.");
    const cents = parseMoney(amount);
    if (!Number.isSafeInteger(cents) || cents == null) return setErr("Informe um valor maior que zero.");
    if (cents > (balances[from] ?? 0)) return setErr("Saldo insuficiente na conta de origem.");
    submitting.current = true;
    setBusy(true); setErr(null);
    try {
      const { error: e } = await supabase.rpc("create_account_transfer", {
        p_from_account_id: from,
        p_to_account_id: to,
        p_amount_cents: cents,
        p_description: desc.trim().slice(0, 120),
      });
      if (e) {
        setErr(/saldo insuficiente/i.test(e.message) ? "O saldo disponível mudou. Atualize as contas e tente novamente."
          : /conta .* indisponível/i.test(e.message) ? "Uma das contas não está mais disponível para transferência."
            : /diferentes/i.test(e.message) ? "Escolha contas diferentes."
              : /row-level security|permission denied|casal/i.test(e.message) ? "Você não tem permissão para transferir entre essas contas."
                : "Não foi possível transferir. Tente novamente.");
        return;
      }
      await qc.invalidateQueries({ queryKey: ["accounts"] });
      toast.success("Transferência registrada");
      onDone();
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };
  const opts = accounts.map((a) => <option key={a.id} value={a.id}>{a.bank}</option>);
  return (
    <div className="flex flex-col gap-4 px-1 pb-[env(safe-area-inset-bottom)]">
      <SheetHeader className="px-0"><SheetTitle className="font-serif text-2xl font-normal text-brand">Transferir entre contas</SheetTitle><SheetDescription>Não conta como receita nem despesa. A transferência é registrada na data de hoje.</SheetDescription></SheetHeader>
      <label className={lbl}>De<select value={from} onChange={(e) => setFrom(e.target.value)} className={field}>{opts}</select></label>
      <label className={lbl}>Para<select value={to} onChange={(e) => setTo(e.target.value)} className={field}>{opts}</select></label>
      <label className={lbl}>Valor<input inputMode="numeric" value={amount} onChange={(e) => setAmount(maskMoney(e.target.value))} placeholder="0,00" className={field} /></label>
      <label className={lbl}>Descrição<input value={desc} maxLength={120} onChange={(e) => setDesc(e.target.value)} className={field} /></label>
      {err && <p role="alert" className="text-sm font-semibold text-expense-fg">{err}</p>}
      <button type="button" onClick={save} disabled={busy} className={btn}>{busy ? "Salvando..." : "Transferir"}</button>
    </div>
  );
}
