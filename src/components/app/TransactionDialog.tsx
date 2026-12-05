import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useCategories, useCouple, type Transaction } from "@/lib/data";
import { parseMoney, todayISO, type Recurrence, type TxType } from "@/lib/finance";
import { CategoryIcon } from "./CategoryIcon";

type Props = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initialType?: TxType;
  editing?: Transaction | null;
};

const centsToInput = (c: number) => (c / 100).toFixed(2).replace(".", ",");

export function TransactionDialog({ open, onOpenChange, initialType = "expense", editing }: Props) {
  const { data: couple } = useCouple();
  const { data: cats = [] } = useCategories();
  const qc = useQueryClient();
  const [type, setType] = useState<TxType>(initialType);
  const [amount, setAmount] = useState("");
  const [desc, setDesc] = useState("");
  const [cat, setCat] = useState("");
  const [date, setDate] = useState(todayISO());
  const [rec, setRec] = useState<Recurrence>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErr(null);
    if (editing) {
      setType(editing.type);
      setAmount(centsToInput(editing.amount_cents));
      setDesc(editing.description);
      setCat(editing.category_id);
      setDate(editing.transaction_date);
      setRec(editing.is_recurring ? editing.recurrence_type : null);
    } else {
      setType(initialType);
      setAmount("");
      setDesc("");
      setCat("");
      setDate(todayISO());
      setRec(null);
    }
  }, [open, editing, initialType]);

  const list = cats.filter((c) => c.type === type);

  const save = async () => {
    const cents = parseMoney(amount);
    if (cents == null) return setErr("Informe um valor maior que zero.");
    if (!cat || !list.some((c) => c.id === cat)) return setErr("Escolha uma categoria.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setErr("Informe uma data válida.");
    if (!couple) return;
    setSaving(true);
    const row = {
      type,
      amount_cents: cents,
      description: desc.trim().slice(0, 120),
      category_id: cat,
      transaction_date: date,
      is_recurring: rec != null,
      recurrence_type: rec,
    };
    const { error } = editing
      ? await supabase.from("transactions").update(row).eq("id", editing.id)
      : await supabase.from("transactions").insert({ ...row, couple_id: couple.coupleId, user_id: couple.userId });
    setSaving(false);
    if (error) return setErr("Não foi possível salvar. Tente novamente.");
    qc.invalidateQueries({ queryKey: ["tx"] });
    toast.success(editing ? "Movimentação atualizada" : "Movimentação registrada");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-3xl bg-cream sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl font-normal text-brand">{editing ? "Editar lançamento" : "Novo lançamento"}</DialogTitle>
          <DialogDescription>Registre uma despesa ou receita do casal.</DialogDescription>
        </DialogHeader>

        <div className="flex rounded-2xl bg-card p-1" role="tablist">
          {(["expense", "income"] as TxType[]).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={type === t}
              onClick={() => {
                setType(t);
                setCat("");
              }}
              className={`min-h-11 flex-1 rounded-xl text-[15px] font-bold tracking-[1px] ${type === t ? "bg-brand text-primary-foreground" : "text-muted-foreground"}`}
            >
              {t === "expense" ? "DESPESA" : "RECEITA"}
            </button>
          ))}
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-sm font-semibold text-foreground">Valor</span>
          <div className="flex items-center rounded-2xl bg-card px-4">
            <span className="text-muted-foreground">R$</span>
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" className="min-h-12 w-full bg-transparent px-2 font-serif text-2xl text-foreground outline-hidden" aria-label="Valor" />
          </div>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-sm font-semibold text-foreground">Descrição</span>
          <input value={desc} maxLength={120} onChange={(e) => setDesc(e.target.value)} placeholder="Ex.: Feira da semana" className="min-h-12 rounded-2xl bg-card px-4 text-foreground outline-hidden" />
        </label>

        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-sm font-semibold text-foreground">Categoria</legend>
          <div className="grid grid-cols-3 gap-2">
            {list.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={cat === c.id}
                onClick={() => setCat(c.id)}
                className={`flex flex-col items-center gap-1 rounded-2xl border-2 bg-card px-1 py-2 text-[12px] font-semibold text-foreground ${cat === c.id ? "border-brand" : "border-transparent"}`}
              >
                <CategoryIcon color={c.color} path={c.icon} size={34} />
                <span className="text-center leading-tight">{c.name}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1">
            <span className="text-sm font-semibold text-foreground">Data</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="min-h-12 rounded-2xl bg-card px-3 text-foreground outline-hidden" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-sm font-semibold text-foreground">Repetir</span>
            <select value={rec ?? ""} onChange={(e) => setRec((e.target.value || null) as Recurrence)} className="min-h-12 rounded-2xl bg-card px-3 text-foreground outline-hidden">
              <option value="">Não repetir</option>
              <option value="weekly">Toda semana</option>
              <option value="monthly">Todo mês</option>
            </select>
          </label>
        </div>
        {date > todayISO() && <p className="text-sm text-muted-foreground">Data futura: entra na Previsão e só conta no saldo quando chegar o dia.</p>}

        {err && <p role="alert" className="text-sm font-semibold text-expense-fg">{err}</p>}

        <button type="button" onClick={save} disabled={saving} className="min-h-12 rounded-2xl bg-brand text-base font-bold text-primary-foreground disabled:opacity-60">
          {saving ? "Salvando..." : "Salvar"}
        </button>
      </DialogContent>
    </Dialog>
  );
}
