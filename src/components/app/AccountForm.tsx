import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Confirm } from "@/components/app/Confirm";
import { SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { firstName, useCouple, type AccountKind, type BankAccount } from "@/lib/data";
import { maskMoney, parseMoney } from "@/lib/finance";

const BANKS = ["Nubank", "Itaú", "Bradesco", "Banco do Brasil", "Caixa", "Santander", "Inter", "C6 Bank", "PicPay", "Mercado Pago", "Outro"];
export const KINDS: Record<AccountKind, string> = { checking: "Corrente", savings: "Poupança", wallet: "Carteira digital/outro" };
export const field = "min-h-12 w-full rounded-2xl bg-card px-4 text-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40";
export const lbl = "flex flex-col gap-1 text-sm font-semibold text-foreground";
export const btn = "min-h-12 rounded-2xl bg-brand px-4 text-base font-bold text-primary-foreground transition-transform active:scale-[0.98] disabled:opacity-60 motion-reduce:transition-none";
// Signed money mask: a leading "-" allows negative balances (e.g. overdraft).
const signed = (v: string) => { const neg = v.trim().startsWith("-"); const m = maskMoney(v); return neg && m ? "-" + m : m; };
const parseSigned = (v: string) => { const neg = v.trim().startsWith("-"); const c = parseMoney(v.replace("-", "")) ?? (v.replace(/\D/g, "") ? 0 : null); return c == null ? null : neg ? -c : c; };

export function AccountForm({ acc, balance, onDone }: { acc?: BankAccount; balance?: number; onDone: () => void }) {
  const { data: couple } = useCouple();
  const qc = useQueryClient();
  const known = acc && BANKS.includes(acc.bank) ? acc.bank : acc ? "Outro" : "Nubank";
  const [bank, setBank] = useState(known);
  const [other, setOther] = useState(acc && known === "Outro" ? acc.bank : "");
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
    const cents = parseSigned(amount || "0");
    if (cents == null || Math.abs(cents) > 100000000000) return setErr("Informe um saldo válido.");
    setBusy(true); setErr(null);
    const fields = { bank: bankName.slice(0, 60), name: bankName.slice(0, 60), kind, owner_id: owner || null };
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
