import { createFileRoute } from "@tanstack/react-router";
import { createPortal } from "react-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState, type TouchEvent } from "react";
import { toast } from "sonner";
import { ChevronDown, ChevronLeft, ChevronRight, Plus, Search, SlidersHorizontal } from "lucide-react";
import { CategoryIcon } from "@/components/app/CategoryIcon";
import { PageHeader } from "@/components/app/PageHeader";
import { TransactionDialog } from "@/components/app/TransactionDialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { firstName, useCategories, useCouple, useTransactions, type Transaction } from "@/lib/data";
import { addDays, addMonths, brl, fromISO, periodRange, statusLabel, todayISO, type Period } from "@/lib/finance";

export const Route = createFileRoute("/_authenticated/movimentacoes")({
  head: () => ({ meta: [{ title: "Movimentações — Duvora" }, { name: "description", content: "Histórico de receitas e despesas do casal." }, { property: "og:title", content: "Movimentações — Duvora" }, { property: "og:description", content: "Histórico de receitas e despesas do casal." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: History,
});

type Kind = "all" | "expense" | "income";
type Per = Period | "all" | "future";
type StatusFilter = "all" | "pending" | "paid";
type HistoryEntry =
  | { kind: "single"; id: string; sortDate: string; tx: Transaction }
  | { kind: "installments"; id: string; sortDate: string; visible: Transaction[]; all: Transaction[]; totalCount: number; totalCents: number; paidCount: number; description: string; type: Transaction["type"] };
const sel = "min-h-11 w-full min-w-0 rounded-2xl bg-cream px-2.5 text-xs text-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40 sm:px-3 sm:text-sm";

function History() {
  const { data: couple } = useCouple();
  const { data: cats = [] } = useCategories();
  const { data: txs = [], isLoading } = useTransactions(couple?.coupleId);
  const qc = useQueryClient();
  const [kind, setKind] = useState<Kind>("all");
  const [per, setPer] = useState<Per>("m");
  const [selectedMonth, setSelectedMonth] = useState(() => todayISO().slice(0, 7));
  const [showFilters, setShowFilters] = useState(false);
  const [cat, setCat] = useState("");
  const [who, setWho] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => new Set());
  const [detail, setDetail] = useState<Transaction | null>(null);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [del, setDel] = useState<Transaction | null>(null);
  const touchOrigin = useRef<{ x: number; y: number } | null>(null);
  const ignoreSwipeClick = useRef(false);
  const today = todayISO();
  const currentYear = today.slice(0, 4);
  const currentMonth = today.slice(0, 7);
  const selectedMonthStart = selectedMonth + "-01";
  const selectedMonthEnd = addDays(addMonths(selectedMonthStart, 1), -1);
  const rawSelectedMonthLabel = fromISO(selectedMonthStart).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const selectedMonthLabel = rawSelectedMonthLabel.charAt(0).toLocaleUpperCase("pt-BR") + rawSelectedMonthLabel.slice(1);
  const selectedMonthStatus = selectedMonth === currentMonth ? "Mês atual" : selectedMonth < currentMonth ? "Histórico" : "Próximo mês";
  const selectedMonthStatusClass = selectedMonth === currentMonth
    ? "bg-brand/10 text-brand"
    : selectedMonth < currentMonth
      ? "bg-secondary text-muted-foreground"
      : "bg-income-bg text-income-fg";
  const monthBalance = txs.filter((t) => t.transaction_date >= selectedMonthStart && t.transaction_date <= selectedMonthEnd).reduce((sum, t) => sum + (t.type === "income" ? t.amount_cents : -t.amount_cents), 0);

  const nameOf = (uid: string) => (uid === couple?.userId ? "Você" : uid === couple?.partner?.id ? firstName(couple.partner) : "Ex-parceiro");
  const catOf = (id: string) => cats.find((c) => c.id === id);
  const dateLabel = (iso: string) => {
    const d = fromISO(iso);
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", ...(iso.slice(0, 4) !== currentYear ? { year: "numeric" as const } : {}) });
  };
  const hasFilters = kind !== "all" || (per !== "m" && per !== "all") || selectedMonth !== currentMonth || !!cat || !!who || !!query || status !== "all";
  const clearFilters = () => { setKind("all"); setPer("m"); setSelectedMonth(currentMonth); setCat(""); setWho(""); setQuery(""); setStatus("all"); };

  const list = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("pt-BR");
    return txs.filter((t) => {
      if (kind !== "all" && t.type !== kind) return false;
      if (cat && t.category_id !== cat) return false;
      if (who && t.user_id !== who) return false;
      if (status === "pending" && t.paid) return false;
      if (status === "paid" && !t.paid) return false;
      if (term) {
        const searchable = [t.description, t.notes, cats.find((c) => c.id === t.category_id)?.name].filter(Boolean).join(" ").toLocaleLowerCase("pt-BR");
        if (!searchable.includes(term)) return false;
      }
      if (per === "future") return t.transaction_date > today;
      if (per === "m") return t.transaction_date >= selectedMonthStart && t.transaction_date <= selectedMonthEnd;
      if (per !== "all") {
        const [f, to] = periodRange(per, today);
        return t.transaction_date >= f && t.transaction_date <= to;
      }
      return true;
    });
  }, [txs, cats, kind, cat, who, status, query, per, today, selectedMonthStart, selectedMonthEnd]);

  const entries = useMemo<HistoryEntry[]>(() => {
    const single: HistoryEntry[] = [];
    const grouped = new Map<string, Transaction[]>();
    for (const t of list) {
      if (!t.installment_group_id) {
        single.push({ kind: "single", id: t.id, sortDate: t.transaction_date, tx: t });
        continue;
      }
      const rows = grouped.get(t.installment_group_id) ?? [];
      rows.push(t);
      grouped.set(t.installment_group_id, rows);
    }
    const result = [...single];
    for (const [id, visibleRows] of grouped) {
      const allRows = txs.filter((t) => t.installment_group_id === id).sort((a, b) => (a.installment_number ?? 0) - (b.installment_number ?? 0));
      const orderedVisible = [...visibleRows].sort((a, b) => (a.installment_number ?? 0) - (b.installment_number ?? 0));
      const upcoming = orderedVisible.filter((t) => !t.paid && t.transaction_date >= today).sort((a, b) => a.transaction_date.localeCompare(b.transaction_date))[0];
      const first = allRows.find((t) => t.installment_number === 1) ?? allRows[0] ?? orderedVisible[0]!;
      const anchor = per === "all" && !query.trim() && status === "all" ? (upcoming ?? first) : (upcoming ?? orderedVisible[0]!);
      const baseDescription = (first.description || catOf(first.category_id)?.name || "Compra parcelada").replace(/\s*\(\d+\/\d+\)$/, "");
      result.push({
        kind: "installments",
        id,
        sortDate: anchor.transaction_date,
        visible: orderedVisible,
        all: allRows,
        totalCount: first.installment_total ?? allRows.length,
        totalCents: allRows.reduce((sum, t) => sum + t.amount_cents, 0),
        paidCount: allRows.filter((t) => t.paid).length,
        description: baseDescription,
        type: first.type,
      });
    }
    return result.sort((a, b) => b.sortDate.localeCompare(a.sortDate));
  }, [list, txs, today, per, query, status, cats]);

  const months = useMemo(() => {
    const grouped = new Map<string, HistoryEntry[]>();
    for (const entry of entries) {
      const month = entry.sortDate.slice(0, 7);
      const rows = grouped.get(month) ?? [];
      rows.push(entry);
      grouped.set(month, rows);
    }
    return [...grouped.entries()].sort(([a], [b]) => b.localeCompare(a));
  }, [entries]);

  const remove = async () => {
    if (!del) return;
    const { error } = await supabase.from("transactions").delete().eq("id", del.id);
    if (error) { toast.error("Não foi possível excluir"); return; }
    qc.invalidateQueries({ queryKey: ["tx"] });
    toast.success("Movimentação excluída");
    setDel(null);
    setDetail(null);
  };

  const transactionCard = (t: Transaction) => {
    const c = catOf(t.category_id);
    return (
      <button type="button" onClick={() => setDetail(t)} className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-[18px] bg-card px-2.5 py-2.5 text-left transition-transform active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100 sm:gap-3 sm:px-3">
        <CategoryIcon color={c?.color ?? "#7A7468"} path={c?.icon ?? ""} />
        <span className="min-w-0">
          <span title={t.description || c?.name} className="block truncate text-sm font-semibold text-foreground sm:text-base">{t.description || c?.name}</span>
          <span className="block truncate text-[11px] text-muted-foreground sm:text-[13px]">
            {dateLabel(t.transaction_date)} · {c?.name} · {nameOf(t.user_id)}
            {t.is_recurring ? " · ↻ Fixo" : ""}
            {t.installment_total ? " · Parcela " + t.installment_number + "/" + t.installment_total : ""}
            {t.transaction_date > today ? " · programada" : ""}
          </span>
          <span className={"mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold sm:text-[11px] " + (t.paid ? "bg-income-bg text-income-fg" : "bg-cream text-muted-foreground")}>{statusLabel(t.type, t.paid)}</span>
        </span>
        <span className={"whitespace-nowrap rounded-[10px] px-2 py-1.5 text-[13px] font-bold tabular-nums sm:px-2.5 sm:text-[15px] " + (t.type === "expense" ? "bg-expense-bg text-expense-fg" : "bg-income-bg text-income-fg")}>
          {t.type === "expense" ? "−" : "+"}{brl(t.amount_cents)}
        </span>
      </button>
    );
  };

  const toggleGroup = (id: string) => setOpenGroups((previous) => {
    const next = new Set(previous);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const changeMonth = (amount: number) => {
    setSelectedMonth((month) => addMonths(month + "-01", amount).slice(0, 7));
    setPer("m");
  };

  const onTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    const touch = event.changedTouches[0];
    if (touch) touchOrigin.current = { x: touch.clientX, y: touch.clientY };
  };

  const onTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const origin = touchOrigin.current;
    const touch = event.changedTouches[0];
    touchOrigin.current = null;
    if (!origin || !touch) return;
    const dx = touch.clientX - origin.x;
    const dy = touch.clientY - origin.y;
    if (Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 1.25) return;
    ignoreSwipeClick.current = true;
    window.setTimeout(() => { ignoreSwipeClick.current = false; }, 400);
    changeMonth(dx < 0 ? 1 : -1);
  };

  return (
    <main className="mx-auto w-full max-w-[480px] pb-24">
      <PageHeader eyebrow="HISTÓRICO" title="Movimentações" />
      <section aria-label="Navegação por mês" className="mx-5 -mt-5 flex min-h-[72px] items-center justify-between gap-2 rounded-3xl bg-card px-2 py-2 shadow-(--shadow-float)">
        <button type="button" aria-label="Mês anterior" onClick={() => changeMonth(-1)} className="flex size-11 shrink-0 items-center justify-center rounded-full text-brand transition-colors duration-150 hover:bg-brand/10 active:bg-brand/15 motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50">
          <ChevronLeft aria-hidden="true" className="size-5" />
        </button>
        <div className="min-w-0 flex-1 text-center">
          <p aria-live="polite" aria-atomic="true" className="truncate text-[15px] font-semibold text-foreground">{selectedMonthLabel}</p>
          <span className={"mt-1 inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold " + selectedMonthStatusClass}>
            {selectedMonthStatus}
          </span>
        </div>
        <button type="button" aria-label="Próximo mês" onClick={() => changeMonth(1)} className="flex size-11 shrink-0 items-center justify-center rounded-full text-brand transition-colors duration-150 hover:bg-brand/10 active:bg-brand/15 motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50">
          <ChevronRight aria-hidden="true" className="size-5" />
        </button>
      </section>
      <div className="mx-5 mt-2 flex justify-end">
        <button type="button" aria-label={showFilters ? "Ocultar filtros" : "Mostrar filtros"} aria-expanded={showFilters} aria-controls="history-filters" onClick={() => setShowFilters((shown) => !shown)} className="flex min-h-10 items-center gap-2 rounded-full bg-card px-3 text-xs font-semibold text-brand shadow-(--shadow-soft) transition-colors hover:bg-brand/5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40">
          <SlidersHorizontal aria-hidden="true" className="size-4" />
          <span>{showFilters ? "Ocultar filtros" : "Filtros"}</span>
          {hasFilters && <span aria-label="filtros ativos" className="size-2 rounded-full bg-brand-mint" />}
        </button>
      </div>
      <section id="history-filters" aria-label="Filtros de movimentações" hidden={!showFilters} className="mx-5 mt-2 flex flex-col gap-2 rounded-3xl bg-card p-3 shadow-(--shadow-float)">
        <div className="flex rounded-2xl bg-cream p-1">
          {([["all", "Todas"], ["expense", "Despesas"], ["income", "Receitas"]] as [Kind, string][]).map(([k, label]) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={"min-h-10 flex-1 rounded-xl text-[15px] font-semibold " + (kind === k ? "bg-brand text-primary-foreground" : "text-muted-foreground")}>
              {label}
            </button>
          ))}
        </div>
        <label className="relative block">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input aria-label="Buscar movimentações" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar movimentação" className="min-h-11 w-full min-w-0 rounded-2xl bg-cream pl-10 pr-3 text-sm text-foreground outline-hidden placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-brand/40" />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <select aria-label="Período" value={per} onChange={(e) => setPer(e.target.value as Per)} className={sel}>
            <option value="all">Todo período</option>
            <option value="d">Hoje</option>
            <option value="w">Semana</option>
            <option value="m">Mês selecionado</option>
            <option value="a">Ano</option>
            <option value="future">Programadas</option>
          </select>
          <select aria-label="Categoria" value={cat} onChange={(e) => setCat(e.target.value)} className={sel}>
            <option value="">Categorias</option>
            {cats.filter((c) => kind === "all" || c.type === kind).map((c) => (
              <option key={c.id} value={c.id}>{c.name}{kind === "all" && c.name === "Outros" ? (c.type === "expense" ? " (desp.)" : " (rec.)") : ""}</option>
            ))}
          </select>
          <select aria-label="Responsável" value={who} onChange={(e) => setWho(e.target.value)} className={sel}>
            <option value="">Todos os responsáveis</option>
            {couple && <option value={couple.userId}>Você</option>}
            {couple?.partner && <option value={couple.partner.id}>{firstName(couple.partner)}</option>}
          </select>
          <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)} className={sel}>
            <option value="all">Todos os status</option>
            <option value="pending">Pendentes</option>
            <option value="paid">Pagos/recebidos</option>
          </select>
        </div>
      </section>
      <section aria-label="Resumo do mês" className="mx-5 mt-2 flex items-center justify-between rounded-2xl bg-card px-4 py-3 shadow-(--shadow-soft)">
        <span className="min-w-0 text-xs font-semibold text-foreground sm:text-sm">Saldo acumulado</span>
        <span className={"shrink-0 text-sm font-bold tabular-nums sm:text-base " + (monthBalance < 0 ? "text-expense-fg" : "text-income-fg")}>{brl(monthBalance)}</span>
      </section>

      {!isLoading && months.length > 0 && (
        <div className="mx-5 mt-3 flex items-center justify-between gap-2 px-1 text-xs text-muted-foreground" aria-live="polite">
          <span>{entries.length} {entries.length === 1 ? "item encontrado" : "itens encontrados"}</span>
          {hasFilters && <button type="button" onClick={clearFilters} className="min-h-9 shrink-0 rounded-lg px-2 font-semibold text-brand focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40">Limpar filtros</button>}
        </div>
      )}

      <div className="touch-pan-y" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onClickCapture={(event) => {
        if (!ignoreSwipeClick.current) return;
        ignoreSwipeClick.current = false;
        event.preventDefault();
        event.stopPropagation();
      }}>
      {isLoading ? (
        <p className="px-5 py-8 text-center text-sm text-muted-foreground">Carregando movimentações...</p>
      ) : months.length === 0 ? (
        <div className="mx-5 mt-4 rounded-3xl bg-card px-5 py-7 text-center">
          <p className="text-foreground">Nenhuma movimentação encontrada.</p>
          {hasFilters && <button type="button" onClick={clearFilters} className="mt-3 min-h-10 rounded-xl px-4 font-semibold text-brand transition-transform active:scale-[0.98]">Limpar busca e filtros</button>}
        </div>
      ) : (
        <div className="space-y-5 px-5 pt-4">
          {months.map(([month, rows]) => (
            <section key={month} aria-label={per === "m" ? selectedMonthLabel : undefined} aria-labelledby={per === "m" ? undefined : "month-" + month}>
              {per !== "m" && <h2 id={"month-" + month} className="mb-2 px-1 font-serif text-lg capitalize text-brand">
                {fromISO(month + "-01").toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}
              </h2>}
              <ul className="flex flex-col gap-2">
                {rows.map((entry) => entry.kind === "single" ? (
                  <li key={entry.id}>{transactionCard(entry.tx)}</li>
                ) : (
                  <li key={entry.id}>
                    <article className="overflow-hidden rounded-[18px] bg-card">
                      <button type="button" aria-expanded={openGroups.has(entry.id)} aria-controls={"installments-" + entry.id.replace(/[^a-zA-Z0-9_-]/g, "")} onClick={() => toggleGroup(entry.id)} className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-3 text-left transition-transform active:scale-[0.99]">
                        <CategoryIcon color={catOf(entry.all[0]?.category_id ?? "")?.color ?? "#7A7468"} path={catOf(entry.all[0]?.category_id ?? "")?.icon ?? ""} />
                        <span className="min-w-0">
                          <span className="block truncate text-base font-semibold text-foreground">{entry.description}</span>
                          <span className="block truncate text-[13px] text-muted-foreground">
                            {status === "pending" ? entry.visible.length + " pendentes de " + entry.totalCount : status === "paid" ? entry.visible.length + " pagas de " + entry.totalCount : entry.visible.length === entry.totalCount ? entry.totalCount + " parcelas" : entry.visible.length + " de " + entry.totalCount + " parcelas"}
                            {" · "}{entry.paidCount} pagas · {Math.max(0, entry.all.length - entry.paidCount)} pendentes
                          </span>
                          <span className="block text-[12px] text-muted-foreground">{entry.sortDate >= today && entry.paidCount < entry.totalCount ? "Próxima: " : "Início: "}{dateLabel(entry.sortDate)}</span>
                        </span>
                        <span className={"flex items-center gap-1 rounded-[10px] px-2.5 py-1.5 text-[14px] font-bold " + (entry.type === "expense" ? "bg-expense-bg text-expense-fg" : "bg-income-bg text-income-fg")}>
                          {brl(entry.totalCents)} <ChevronDown aria-hidden="true" className={"size-4 transition-transform duration-150 motion-reduce:transition-none " + (openGroups.has(entry.id) ? "rotate-180" : "")} />
                        </span>
                      </button>
                      {openGroups.has(entry.id) && (
                        <ul id={"installments-" + entry.id.replace(/[^a-zA-Z0-9_-]/g, "")} aria-label={"Parcelas de " + entry.description} className="flex flex-col gap-2 border-t border-cream p-2">
                          {entry.visible.map((t) => <li key={t.id}>{transactionCard(t)}</li>)}
                        </ul>
                      )}
                    </article>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      </div>

      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-3xl bg-cream p-4 sm:max-w-[420px] sm:p-6">
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle className="font-serif text-2xl font-normal text-brand">{detail.description || catOf(detail.category_id)?.name}</DialogTitle>
                <DialogDescription>{detail.type === "expense" ? "Despesa" : "Receita"}</DialogDescription>
              </DialogHeader>
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 rounded-2xl bg-card p-3 text-sm sm:gap-x-4 sm:p-4 sm:text-[15px]">
                <dt className="text-muted-foreground">Valor</dt><dd className="min-w-0 break-words font-bold text-foreground">{brl(detail.amount_cents)}</dd>
                <dt className="text-muted-foreground">Categoria</dt><dd className="min-w-0 break-words text-foreground">{catOf(detail.category_id)?.name}</dd>
                <dt className="text-muted-foreground">Data</dt><dd className="min-w-0 break-words text-foreground">{fromISO(detail.transaction_date).toLocaleDateString("pt-BR")}</dd>
                <dt className="text-muted-foreground">Repetição</dt><dd className="min-w-0 break-words text-foreground">{detail.installment_total ? "Parcela " + detail.installment_number + "/" + detail.installment_total : detail.recurrence_type === "weekly" ? "Fixo · toda semana" : detail.recurrence_type === "monthly" ? "Fixo · todo mês" : "Não repete"}</dd>
                <dt className="text-muted-foreground">Status</dt><dd className="min-w-0 break-words font-semibold text-foreground">{statusLabel(detail.type, detail.paid)}</dd>
                {detail.notes && (<><dt className="text-muted-foreground">Observações</dt><dd className="min-w-0 whitespace-pre-wrap break-words text-foreground">{detail.notes}</dd></>)}
                <dt className="text-muted-foreground">Lançado por</dt><dd className="min-w-0 break-words text-foreground">{nameOf(detail.user_id)}</dd>
              </dl>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setDel(detail)} className="min-h-12 rounded-2xl border-2 border-expense-fg font-bold text-expense-fg">Excluir</button>
                <button type="button" onClick={() => { setEditing(detail); setDetail(null); setEditOpen(true); }} className="min-h-12 rounded-2xl bg-brand font-bold text-primary-foreground">Editar</button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {createPortal(
        <div
          className="pointer-events-none fixed inset-x-0 z-50 mx-auto w-full max-w-[480px] px-4"
          style={{ bottom: "calc(72px + env(safe-area-inset-bottom))" }}
        >
          <button
            type="button"
            aria-label="Novo lançamento"
            aria-haspopup="dialog"
            aria-expanded={editOpen && !editing}
            title="Novo lançamento"
            onClick={() => { setEditing(null); setEditOpen(true); }}
            className="pointer-events-auto ml-auto flex size-14 shrink-0 items-center justify-center rounded-full bg-brand-mint text-brand shadow-(--shadow-fab) transition-transform duration-150 hover:scale-[1.02] active:scale-[0.96] motion-reduce:transition-none motion-reduce:hover:scale-100 motion-reduce:active:scale-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50"
          >
            <Plus aria-hidden="true" className="size-6" strokeWidth={2.5} />
          </button>
        </div>,
        document.body,
      )}

      <TransactionDialog open={editOpen} onOpenChange={setEditOpen} initialType={kind === "income" ? "income" : "expense"} editing={editing} />

      <AlertDialog open={!!del} onOpenChange={(o) => !o && setDel(null)}>
        <AlertDialogContent className="rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir movimentação?</AlertDialogTitle>
            <AlertDialogDescription>{del && del.description + " — " + brl(del.amount_cents) + ". Essa ação não pode ser desfeita."}</AlertDialogDescription>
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