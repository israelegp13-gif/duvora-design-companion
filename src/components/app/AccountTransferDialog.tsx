import { useMemo, useRef, useState } from "react";
import { ArrowDownUp, ArrowRight, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import type { BankAccount } from "@/lib/data";
import { brl, maskMoney, parseMoney } from "@/lib/finance";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: BankAccount[];
  balances: Record<string, number>;
  userId: string;
  onDone: () => void;
};

const field = "min-h-12 w-full rounded-2xl bg-cream px-4 text-sm text-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40";
const label = "flex flex-col gap-1.5 text-sm font-semibold text-foreground";

export function AccountTransferDialog({ open, onOpenChange, accounts, balances, userId, onDone }: Props) {
  const activeAccounts = useMemo(() => accounts.filter((account) => !account.archived_at), [accounts]);
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);

  const ownerLabel = (account: BankAccount) => account.owner_id == null
    ? "Compartilhada"
    : account.owner_id === userId ? "Você" : "Parceiro(a)";
  const from = activeAccounts.find((account) => account.id === fromId);
  const to = activeAccounts.find((account) => account.id === toId);
  const cents = parseMoney(amount);
  const available = from ? (balances[from.id] ?? 0) : 0;

  const close = (next: boolean) => {
    if (busy) return;
    onOpenChange(next);
    if (!next) {
      setFromId(""); setToId(""); setAmount(""); setDescription(""); setError("");
    }
  };

  const submit = async () => {
    if (busy || submitting.current) return;
    if (!from || !to) return setError("Selecione as contas de origem e destino.");
    if (from.id === to.id) return setError("A conta de origem deve ser diferente da conta de destino.");
    if (!Number.isSafeInteger(cents) || cents == null || cents <= 0) return setError("Informe um valor válido maior que zero.");
    if (cents > available) return setError("O valor excede o saldo disponível na conta de origem.");
    submitting.current = true;
    setBusy(true); setError("");
    try {
      const { error: insertError } = await supabase.rpc("create_account_transfer", {
        p_from_account_id: from.id,
        p_to_account_id: to.id,
        p_amount_cents: cents,
        p_description: description.trim().slice(0, 120) || "Transferência entre contas",
      });
      if (insertError) {
        const message = /saldo insuficiente/i.test(insertError.message)
          ? "O saldo disponível mudou. Atualize as contas e tente novamente."
          : /conta .* indisponível/i.test(insertError.message)
            ? "Uma das contas não está mais disponível para transferência."
            : /row-level security|permission denied|casal/i.test(insertError.message)
              ? "Você não tem permissão para transferir entre essas contas."
              : "Não foi possível realizar a transferência. Confira os dados e tente novamente.";
        setError(message);
        return;
      }
      toast.success("Transferência realizada com sucesso.");
      onDone();
      close(false);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-[28px] border-0 bg-card p-5 sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl font-normal text-brand">Transferir saldo</DialogTitle>
          <DialogDescription>Movimente dinheiro entre as contas do casal sem registrar receita ou despesa.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <label className={label}>Conta de origem
            <select className={field} value={fromId} onChange={(event) => { setFromId(event.target.value); if (event.target.value === toId) setToId(""); setError(""); }}>
              <option value="">Selecione de onde sai</option>
              {activeAccounts.map((account) => <option key={account.id} value={account.id}>{account.bank} · {ownerLabel(account)} · {brl(balances[account.id] ?? 0)}</option>)}
            </select>
            {from && <span className="text-xs font-medium text-muted-foreground">Saldo disponível: {brl(available)}</span>}
          </label>
          <div className="flex justify-center text-brand"><ArrowDownUp aria-hidden="true" className="size-5" /></div>
          <label className={label}>Conta de destino
            <select className={field} value={toId} onChange={(event) => { setToId(event.target.value); setError(""); }}>
              <option value="">Selecione para onde vai</option>
              {activeAccounts.filter((account) => account.id !== fromId).map((account) => <option key={account.id} value={account.id}>{account.bank} · {ownerLabel(account)} · {brl(balances[account.id] ?? 0)}</option>)}
            </select>
          </label>
          {from && to && <div className="flex items-center justify-between rounded-2xl bg-cream p-3 text-xs font-semibold text-muted-foreground">
            <span className="flex min-w-0 items-center gap-1"><Wallet className="size-4 shrink-0" />{from.bank}</span>
            <ArrowRight className="size-4 shrink-0 text-brand" />
            <span className="min-w-0 text-right">{to.bank}</span>
          </div>}
          <label className={label}>Valor da transferência
            <input className={field + " text-lg tabular-nums"} inputMode="numeric" placeholder="0,00" value={amount} onChange={(event) => { setAmount(maskMoney(event.target.value)); setError(""); }} />
          </label>
          <label className={label}>Descrição <span className="font-normal text-muted-foreground">(opcional)</span>
            <input className={field} maxLength={120} placeholder="Ex.: Reserva do mês" value={description} onChange={(event) => setDescription(event.target.value)} />
          </label>
          {from && to && cents != null && cents > 0 && cents <= available && (
            <div className="rounded-2xl bg-brand/5 p-3 text-sm">
              <div className="flex justify-between gap-2"><span className="text-muted-foreground">Novo saldo · {from.bank}</span><strong>{brl(available - cents)}</strong></div>
              <div className="mt-1 flex justify-between gap-2"><span className="text-muted-foreground">Novo saldo · {to.bank}</span><strong>{brl((balances[to.id] ?? 0) + cents)}</strong></div>
              <p className="mt-2 text-xs text-muted-foreground">O saldo total do casal permanece igual.</p>
            </div>
          )}
          {error && <p role="alert" className="text-sm font-semibold text-expense-fg">{error}</p>}
          <button type="button" onClick={submit} disabled={busy || activeAccounts.length < 2} className="min-h-12 rounded-2xl bg-brand px-4 text-sm font-bold text-primary-foreground transition-colors hover:bg-brand/90 disabled:opacity-60">
            {busy ? "Transferindo..." : "Confirmar transferência"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
