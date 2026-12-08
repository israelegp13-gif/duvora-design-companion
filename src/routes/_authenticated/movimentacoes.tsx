import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { CategoryIcon } from "@/components/app/CategoryIcon";
import { PageHeader } from "@/components/app/PageHeader";
import { TransactionDialog } from "@/components/app/TransactionDialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { firstName, useCategories, useCouple, useTransactions, type Transaction } from "@/lib/data";
import { brl, fromISO, periodRange, statusLabel, todayISO, type Period } from "@/lib/finance";

export const Route = createFileRoute("/_authenticated/movimentacoes")({
  head: () => ({ meta: [{ title: "Movimentações — Duvora" }, { name: "description", content: "Histórico de receitas e despesas do casal." }, { property: "og:title", content: "Movimentações — Duvora" }, { property: "og:description", content: "Histórico de receitas e despesas do casal." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: History,
});

type Kind = "all" | "expense" | "income";
type Per = Period | "all" | "future";
const sel = "min-h-11 rounded-2xl bg-card px-3 text-[15px] text-foreground outline-hidden";

function History() {
  const { data: couple } = useCouple();
  const { data: cats = [] } = useCategories();
  const { data: txs = [], isLoading } = useTransactions(couple?.coupleId);
  const qc = useQueryClient();
  const [kind, setKind] = useState<Kind>("all");
  const [per, setPer] = useState<Per>("all");
  const [cat, setCat] = useState("");
  const [who, setWho] = useState("");
  const [detail, setDetail] = useState<Transaction | null>(null);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [del, setDel] = useState<Transaction | null>(null);
  const today = todayISO();

  const nameOf = (uid: string) => (uid === couple?.userId ? "Você" : uid === couple?.partner?.id ? firstName(couple.partner) : "Ex-parceiro");
  const catOf = (id: string) => cats.find((c) => c.id === id);

  const list = useMemo(() => {
    return txs.filter((t) => {
      if (kind !== "all" && t.type !== kind) return false;
      if (cat && t.category_id !== cat) return false;
      if (who && t.user_id !== who) return false;
      if (per === "future") return t.transaction_date > today;
      if (per !== "all") {
        const [f, to] = periodRange(per, today);
        return t.transaction_date >= f && t.transaction_date <= to;
      }
      return true;
    });
  }, [txs, kind, cat, who, per, today]);

  const remove = async () => {
    if (!del) return;
    const { error } = await supabase.from("transactions").delete().eq("id", del.id);
    if (error) { toast.error("Não foi possível excluir"); return; }
    qc.invalidateQueries({ queryKey: ["tx"] });
    toast.success("Movimentação excluída");
    setDel(null);
    setDetail(null);
  };

  return (
    <main className="mx-auto w-full max-w-[480px]">
      <PageHeader eyebrow="HISTÓRICO" title="Movimentações" />
      <section className="mx-5 -mt-5 flex flex-col gap-2 rounded-3xl bg-card p-3 shadow-(--shadow-float)">
        <div className="flex rounded-2xl bg-cream p-1">
          {([["all", "Todas"], ["expense", "Despesas"], ["income", "Receitas"]] as [Kind, string][]).map(([k, l]) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`min-h-10 flex-1 rounded-xl text-[15px] font-semibold ${kind === k ? "bg-brand text-primary-foreground" : "text-muted-foreground"}`}>
              {l}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2">
          <select aria-label="Período" value={per} onChange={(e) => setPer(e.target.value as Per)} className={`${sel} bg-cream`}>
            <option value="all">Todo período</option>
            <option value="d">Hoje</option>
            <option value="w">Semana</option>
            <option value="m">Mês</option>
            <option value="a">Ano</option>
            <option value="future">Programadas</option>
          </select>
          <select aria-label="Categoria" value={cat} onChange={(e) => setCat(e.target.value)} className={`${sel} min-w-0 bg-cream`}>
            <option value="">Categorias</option>
            {cats.filter((c) => kind === "all" || c.type === kind).map((c) => (
              <option key={c.id} value={c.id}>{c.name}{kind === "all" && c.name === "Outros" ? (c.type === "expense" ? " (desp.)" : " (rec.)") : ""}</option>
            ))}
          </select>
          <select aria-label="Responsável" value={who} onChange={(e) => setWho(e.target.value)} className={`${sel} min-w-0 bg-cream`}>
            <option value="">Todos</option>
            {couple && <option value={couple.userId}>Você</option>}
            {couple?.partner && <option value={couple.partner.id}>{firstName(couple.partner)}</option>}
          </select>
        </div>
      </section>

      <ul className="flex flex-col gap-2 px-5 pt-3.5 pb-5">
        {!isLoading && list.length === 0 && <li className="rounded-[18px] bg-card px-4 py-6 text-center text-muted-foreground">Nenhuma movimentação encontrada.</li>}
        {list.map((t) => {
          const c = catOf(t.category_id);
          return (
            <li key={t.id}>
              <button type="button" onClick={() => setDetail(t)} className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-[18px] bg-card px-3 py-2.5 text-left">
                <CategoryIcon color={c?.color ?? "#7A7468"} path={c?.icon ?? ""} />
                <span className="min-w-0">
                  <span className="block truncate text-base font-semibold text-foreground">{t.description || c?.name}</span>
                  <span className="block truncate text-[13px] text-muted-foreground">
                    {fromISO(t.transaction_date).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })} · {c?.name} · {nameOf(t.user_id)}
                    {t.is_recurring ? " · ↻ Fixo" : ""}
                    {t.installment_total ? ` · ${t.installment_number}/${t.installment_total}` : ""}
                    {t.transaction_date > today ? " · programada" : ""}
                  </span>
                  <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${t.paid ? "bg-income-bg text-income-fg" : "bg-cream text-muted-foreground"}`}>{statusLabel(t.type, t.paid)}</span>
                </span>
                <span className={`rounded-[10px] px-2.5 py-1.5 text-[15px] font-bold ${t.type === "expense" ? "bg-expense-bg text-expense-fg" : "bg-income-bg text-income-fg"}`}>
                  {t.type === "expense" ? "−" : "+"}{brl(t.amount_cents)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="rounded-3xl bg-cream sm:max-w-[420px]">
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle className="font-serif text-2xl font-normal text-brand">{detail.description || catOf(detail.category_id)?.name}</DialogTitle>
                <DialogDescription>{detail.type === "expense" ? "Despesa" : "Receita"}</DialogDescription>
              </DialogHeader>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-2xl bg-card p-4 text-[15px]">
                <dt className="text-muted-foreground">Valor</dt><dd className="font-bold text-foreground">{brl(detail.amount_cents)}</dd>
                <dt className="text-muted-foreground">Categoria</dt><dd className="text-foreground">{catOf(detail.category_id)?.name}</dd>
                <dt className="text-muted-foreground">Data</dt><dd className="text-foreground">{fromISO(detail.transaction_date).toLocaleDateString("pt-BR")}</dd>
                <dt className="text-muted-foreground">Repetição</dt><dd className="text-foreground">{detail.installment_total ? `Parcela ${detail.installment_number}/${detail.installment_total}` : detail.recurrence_type === "weekly" ? "Fixo · toda semana" : detail.recurrence_type === "monthly" ? "Fixo · todo mês" : "Não repete"}</dd>
                <dt className="text-muted-foreground">Status</dt><dd className="font-semibold text-foreground">{statusLabel(detail.type, detail.paid)}</dd>
                {detail.notes && (<><dt className="text-muted-foreground">Observações</dt><dd className="whitespace-pre-wrap break-words text-foreground">{detail.notes}</dd></>)}
                <dt className="text-muted-foreground">Lançado por</dt><dd className="text-foreground">{nameOf(detail.user_id)}</dd>
              </dl>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setDel(detail)} className="min-h-12 rounded-2xl border-2 border-expense-fg font-bold text-expense-fg">Excluir</button>
                <button type="button" onClick={() => { setEditing(detail); setDetail(null); setEditOpen(true); }} className="min-h-12 rounded-2xl bg-brand font-bold text-primary-foreground">Editar</button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <TransactionDialog open={editOpen} onOpenChange={setEditOpen} editing={editing} />

      <AlertDialog open={!!del} onOpenChange={(o) => !o && setDel(null)}>
        <AlertDialogContent className="rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir movimentação?</AlertDialogTitle>
            <AlertDialogDescription>{del && `${del.description || catOf(del.category_id)?.name} — ${brl(del.amount_cents)}. Essa ação não pode ser desfeita.`}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={remove} className="bg-expense-fg text-white hover:bg-expense-fg/90">Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
