import { useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAccounts, useCategories, useCouple, type Transaction } from "@/lib/data";
import { brl, buildInstallments, maskMoney, parseMoney, splitCents, statusLabel, todayISO, type TxType } from "@/lib/finance";
import { CategoryIcon } from "./CategoryIcon";
import { CreateCategorySheet } from "./CreateCategorySheet";

type Props = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initialType?: TxType;
  editing?: Transaction | null;
  editingOccurrence?: { transactionId: string; occurrenceDate: string } | null;
};
type Mode = "single" | "fixed" | "installment";
type Freq = "monthly" | "weekly";

const centsToInput = (c: number) => maskMoney(String(c));
const field = "min-h-10 rounded-2xl bg-card px-3 text-sm text-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40";
const label = "text-sm font-semibold text-foreground";

export function TransactionDialog({ open, onOpenChange, initialType = "expense", editing, editingOccurrence }: Props) {
  const { data: couple } = useCouple();
  const { data: cats = [] } = useCategories();
  const { data: accData } = useAccounts(couple?.coupleId);
  const qc = useQueryClient();
  const [account, setAccount] = useState("");
  const [type, setType] = useState<TxType>(initialType);
  const [amount, setAmount] = useState("");
  const [desc, setDesc] = useState("");
  const [notes, setNotes] = useState("");
  const [cat, setCat] = useState("");
  const [date, setDate] = useState(todayISO());
  const [mode, setMode] = useState<Mode>("single");
  const [freq, setFreq] = useState<Freq>("monthly");
  const [count, setCount] = useState(2);
  const [paid, setPaid] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [categorySheetOpen, setCategorySheetOpen] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    if (!open) return;
    setErr(null);
    if (editing) {
      setType(editing.type);
      setAmount(centsToInput(editing.amount_cents));
      setDesc(editing.description);
      setNotes(editing.notes ?? "");
      setCat(editing.category_id);
      setDate(editing.transaction_date);
      setMode(editing.installment_total ? "installment" : editing.is_recurring ? "fixed" : "single");
      setFreq(editing.recurrence_type === "weekly" ? "weekly" : "monthly");
      setCount(editing.installment_total ?? 2);
      setPaid(editing.paid);
      setAccount(editing.account_id ?? "");
    } else {
      setType(initialType);
      setAmount("");
      setDesc("");
      setNotes("");
      setCat("");
      setDate(todayISO());
      setMode("single");
      setFreq("monthly");
      setCount(2);
      setPaid(false);
      setAccount("");
    }
  }, [open, editing, initialType]);

  const accountOpts = (accData?.accounts ?? []).filter((a) => !a.archived_at || a.id === editing?.account_id);
  const list = cats.filter((c) => c.type === type);
  const isInstallmentEdit = !!editing?.installment_total;
  const isOccurrenceEdit = !!editingOccurrence;
  const cents = parseMoney(amount);
  const parts = mode === "installment" && !editing && cents ? splitCents(cents, count) : null;
  const statusOpts: [boolean, string][] = [[false, statusLabel(type, false)], [true, statusLabel(type, true)]];

  const switchType = (t: TxType) => {
    setType(t);
    if (!cats.some((c) => c.id === cat && c.type === t)) setCat("");
  };

  const save = async () => {
    if (busy.current) return;
    if (cents == null) return setErr("Informe um valor maior que zero.");
    if (!cat || !list.some((c) => c.id === cat)) return setErr("Escolha uma categoria.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setErr("Informe uma data válida.");
    if (mode === "installment" && !editing && (count < 2 || count > 60)) return setErr("Escolha de 2 a 60 parcelas.");
    if (mode === "installment" && !editing && cents < count) return setErr("Valor total muito baixo para esse número de parcelas.");
    if (!couple) return;
    busy.current = true;
    setSaving(true);
    const common = { type, category_id: cat, notes: notes.trim().slice(0, 500), account_id: account || null };
    let error: unknown = null;
    if (editingOccurrence && editing) {
      const { error: overrideError } = await supabase.from("recurrence_occurrence_overrides").upsert({
        couple_id: couple.coupleId,
        transaction_id: editingOccurrence.transactionId,
        occurrence_date: editingOccurrence.occurrenceDate,
        ...common,
        amount_cents: cents,
        description: desc.trim().slice(0, 120),
        paid,
        updated_at: new Date().toISOString(),
      }, { onConflict: "transaction_id,occurrence_date" });
      error = overrideError;
      if (!error && date !== editingOccurrence.occurrenceDate) {
        const { error: moveError } = await supabase.from("recurrence_exceptions").upsert({
          couple_id: couple.coupleId,
          transaction_id: editingOccurrence.transactionId,
          occurrence_date: editingOccurrence.occurrenceDate,
          action: "move",
          moved_to_date: date,
        }, { onConflict: "transaction_id,occurrence_date" });
        error = moveError;
      } else if (!error) {
        const { error: resetError } = await supabase.from("recurrence_exceptions").delete()
          .eq("transaction_id", editingOccurrence.transactionId)
          .eq("occurrence_date", editingOccurrence.occurrenceDate);
        error = resetError;
      }
    } else if (editing) {
      // Editing touches only this row; other installments stay unchanged.
      const row = {
        ...common,
        amount_cents: cents,
        description: desc.trim().slice(0, 120),
        transaction_date: date,
        paid,
        ...(isInstallmentEdit ? {} : { is_recurring: mode === "fixed", recurrence_type: mode === "fixed" ? freq : null }),
      };
      ({ error } = await supabase.from("transactions").update(row).eq("id", editing.id));
    } else if (mode === "installment") {
      const group = crypto.randomUUID();
      const rows = buildInstallments(cents, count, date, desc).map((r) => ({
        ...common,
        ...r,
        paid: false,
        is_recurring: false,
        recurrence_type: null,
        installment_group_id: group,
        couple_id: couple.coupleId,
        user_id: couple.userId,
      }));
      ({ error } = await supabase.from("transactions").insert(rows));
    } else {
      ({ error } = await supabase.from("transactions").insert({
        ...common,
        amount_cents: cents,
        description: desc.trim().slice(0, 120),
        transaction_date: date,
        paid,
        is_recurring: mode === "fixed",
        recurrence_type: mode === "fixed" ? freq : null,
        couple_id: couple.coupleId,
        user_id: couple.userId,
      }));
    }
    busy.current = false;
    setSaving(false);
    if (error) return setErr("Não foi possível salvar. Tente novamente.");
    qc.invalidateQueries({ queryKey: ["tx"] });
    toast.success(isOccurrenceEdit ? "Ocorrência atualizada" : editing ? "Movimentação atualizada" : mode === "installment" ? `${count} parcelas registradas` : "Movimentação registrada");
    onOpenChange(false);
  };

  const modeBtn = (m: Mode, l: string) => (
    <button
      key={m}
      type="button"
      aria-pressed={mode === m}
      disabled={!!editing && (isOccurrenceEdit || (isInstallmentEdit ? m !== "installment" : m === "installment"))}
      onClick={() => setMode(m)}
      className={`min-h-11 flex-1 rounded-xl text-[14px] font-semibold transition-colors disabled:opacity-40 ${mode === m ? "bg-brand text-primary-foreground" : "text-muted-foreground"}`}
    >
      {l}
    </button>
  );

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-3 overflow-x-hidden overflow-y-auto overscroll-contain rounded-3xl bg-cream p-4 sm:max-h-[min(88dvh,760px)] sm:max-w-[440px] sm:gap-3 sm:p-5">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl font-normal text-brand">{isOccurrenceEdit ? "Editar esta ocorrência" : editing ? "Editar lançamento" : "Novo lançamento"}</DialogTitle>
          <DialogDescription>{isOccurrenceEdit ? "As alterações valem somente para esta data. As próximas ocorrências permanecem iguais." : "Registre uma despesa ou receita do casal."}</DialogDescription>
        </DialogHeader>

        <div className="flex rounded-2xl bg-card p-1" role="tablist" aria-label="Tipo">
          {(["expense", "income"] as TxType[]).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={type === t} onClick={() => switchType(t)} className={`min-h-11 flex-1 rounded-xl text-[15px] font-bold tracking-[1px] transition-colors ${type === t ? "bg-brand text-primary-foreground" : "text-muted-foreground"}`}>
              {t === "expense" ? "DESPESA" : "RECEITA"}
            </button>
          ))}
        </div>

        <label className="flex flex-col items-center gap-1 rounded-3xl bg-card px-4 py-3">
          <span className="text-xs font-semibold tracking-[1px] text-muted-foreground uppercase">{mode === "installment" && !editing ? "Valor total da compra" : "Valor"}</span>
          <span className="flex items-baseline justify-center gap-1">
            <span className="font-serif text-2xl text-muted-foreground">R$</span>
            <input id="transaction-amount" name="amount" autoComplete="off" inputMode="numeric" value={amount} onChange={(e) => setAmount(maskMoney(e.target.value))} placeholder="0,00" aria-label="Valor" className={`w-full min-w-0 max-w-[240px] bg-transparent text-center font-serif text-[34px] leading-tight outline-hidden ${type === "expense" ? "text-expense-fg" : "text-income-fg"}`} />
          </span>
        </label>

        <label className="flex flex-col gap-1">
          <span className={label}>Descrição</span>
          <input id="transaction-description" name="description" autoComplete="off" value={desc} maxLength={120} onChange={(e) => setDesc(e.target.value)} placeholder="Ex.: Feira da semana" className={field} />
        </label>

        <fieldset className="flex flex-col gap-1">
          <div className="mb-1 flex items-center justify-between gap-2">
            <legend className={label}>Categoria</legend>
            <button type="button" onClick={() => setCategorySheetOpen(true)} aria-label="Cadastrar nova categoria" className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-brand/20 bg-card px-3 text-xs font-bold text-brand transition-[background-color,transform] hover:bg-brand/5 active:scale-95 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40">
              <Plus aria-hidden="true" className="size-3.5" strokeWidth={2.5} />
              Nova categoria
            </button>
          </div>
          <div className="grid max-h-40 grid-cols-3 gap-2 overflow-y-auto overscroll-contain pr-1 sm:max-h-44">
            {list.map((c) => (
              <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => setCat(c.id)} className={`flex flex-col items-center gap-1 rounded-2xl border-2 bg-card px-1 py-2 text-[12px] font-semibold text-foreground transition-transform active:scale-95 ${cat === c.id ? "border-brand" : "border-transparent"}`}>
                <CategoryIcon color={c.color} path={c.icon} size={34} />
                <span className="text-center leading-tight">{c.name}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <label className="flex flex-col gap-1">
          <span className={label}>{type === "expense" ? "Conta de saída" : "Conta de entrada"} <span className="font-normal text-muted-foreground">(opcional)</span></span>
          <select id="transaction-account" name="account_id" value={account} onChange={(e) => setAccount(e.target.value)} className={`${field} px-3`}>
            <option value="">Não informar conta</option>
            {accountOpts.map((a) => {
              const bank = a.bank?.trim() ?? "";
              const name = a.name?.trim() ?? "";
              const sameLabel = bank.localeCompare(name, "pt-BR", { sensitivity: "base" }) === 0;
              const accountLabel = bank && name && !sameLabel ? `${bank} · ${name}` : (name || bank || "Conta");
              return <option key={a.id} value={a.id}>{accountLabel}{a.archived_at ? " (arquivada)" : ""}</option>;
            })}
          </select>
          <span className="text-[12px] text-muted-foreground">O saldo da conta muda só quando o lançamento estiver {type === "expense" ? "pago" : "recebido"} e com data até hoje.</span>
        </label>

        <label className="flex flex-col gap-1">
          <span className={label}>{mode === "installment" && !editing ? "Data da 1ª parcela" : "Data"}</span>
          <input id="transaction-date" name="transaction_date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={`${field} px-3`} />
        </label>

        {!isOccurrenceEdit && <fieldset className="flex flex-col gap-2 rounded-3xl bg-card p-3">
          <legend className={`mb-1 ${label}`}>Repetição</legend>
          <div className="flex rounded-2xl bg-cream p-1">
            {modeBtn("single", "Não repetir")}
            {modeBtn("fixed", "Fixo")}
            {modeBtn("installment", "Parcelado")}
          </div>
          {mode === "fixed" && (
            <div className="flex flex-col gap-2">
              <div className="flex gap-2">
                {(["monthly", "weekly"] as Freq[]).map((f) => (
                  <button key={f} type="button" aria-pressed={freq === f} onClick={() => setFreq(f)} className={`min-h-10 flex-1 rounded-xl border-2 text-[14px] font-semibold ${freq === f ? "border-brand text-brand" : "border-transparent bg-cream text-muted-foreground"}`}>
                    {f === "monthly" ? "Todo mês" : "Toda semana"}
                  </button>
                ))}
              </div>
              <p className="text-[13px] text-muted-foreground">Lançamento fixo: as próximas ocorrências aparecem na Previsão. Não pode ser parcelado.</p>
            </div>
          )}
          {mode === "installment" && editing && (
            <p className="text-[13px] text-muted-foreground">Parcela {editing.installment_number}/{editing.installment_total}. As alterações valem só para esta parcela.</p>
          )}
          {mode === "installment" && !editing && (
            <div className="flex flex-col gap-2">
              <label className="flex items-center justify-between gap-3">
                <span className="text-[14px] font-semibold text-foreground">Parcelas</span>
                <select id="installment-count" name="installment_count" value={count} onChange={(e) => setCount(Number(e.target.value))} className="min-h-10 rounded-xl bg-cream px-3 text-foreground outline-hidden">
                  {Array.from({ length: 59 }, (_, i) => i + 2).map((n) => <option key={n} value={n}>{n}x</option>)}
                </select>
              </label>
              <p aria-live="polite" className="rounded-2xl bg-cream px-3 py-2 text-[14px] text-foreground">
                {parts ? (
                  <>
                    <strong>{count}x de {brl(parts[parts.length - 1] ?? 0)}</strong>
                    {parts[0] !== parts[parts.length - 1] && <> (1ª de {brl(parts[0] ?? 0)})</>}
                    <span className="block text-[13px] text-muted-foreground">Total conferido: {brl(parts.reduce((a, b) => a + b, 0))} · mensal, começa {statusLabel(type, false).toLowerCase()}</span>
                  </>
                ) : (
                  <span className="text-muted-foreground">Digite o valor total para ver as parcelas.</span>
                )}
              </p>
              <p className="text-[13px] text-muted-foreground">Cada parcela vira um lançamento próprio, com status individual. Não pode ser fixo.</p>
            </div>
          )}
        </fieldset>}

        {!(mode === "installment" && !editing) && (
          <fieldset className="flex flex-col gap-1">
            <legend className={`mb-1 ${label}`}>Status</legend>
            <div className="flex rounded-2xl bg-card p-1" role="group" aria-label="Status do lançamento">
              {statusOpts.map(([v, l]) => (
                <button key={l} type="button" aria-pressed={paid === v} onClick={() => setPaid(v)} className={`min-h-11 flex-1 rounded-xl text-[15px] font-semibold transition-colors ${paid === v ? (v ? "bg-brand text-primary-foreground" : "bg-income-bg text-income-fg") : "text-muted-foreground"}`}>
                  {v ? "✓ " : ""}{l}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <label className="flex flex-col gap-1">
          <span className={label}>Observações <span className="font-normal text-muted-foreground">(opcional)</span></span>
          <textarea id="transaction-notes" name="notes" value={notes} maxLength={500} rows={3} onChange={(e) => setNotes(e.target.value)} placeholder="Detalhes, combinados, forma de pagamento..." className={`${field} resize-none py-3`} />
          <span className="self-end text-[12px] text-muted-foreground">{notes.length}/500</span>
        </label>

        {date > todayISO() && <p className="text-sm text-muted-foreground">Data futura: entra na Previsão e só conta no saldo quando chegar o dia.</p>}
        {err && <p role="alert" className="text-sm font-semibold text-expense-fg">{err}</p>}

        <button type="button" onClick={save} disabled={saving} className="min-h-12 rounded-2xl bg-brand text-base font-bold text-primary-foreground transition-transform active:scale-[0.98] disabled:opacity-60">
          {saving ? "Salvando..." : "Salvar"}
        </button>
      </DialogContent>
    </Dialog>
    <CreateCategorySheet open={categorySheetOpen} onOpenChange={setCategorySheetOpen} coupleId={couple?.coupleId} />
    </>
  );
}
