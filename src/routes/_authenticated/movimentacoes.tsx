import { createFileRoute } from "@tanstack/react-router";
import { createPortal } from "react-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState, type TouchEvent } from "react";
import { toast } from "sonner";
import { ArrowLeftRight, ChevronDown, ChevronLeft, ChevronRight, Download, Eye, EyeOff, FileUp, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { AccountForm } from "@/components/app/AccountForm";
import { AccountTransferDialog } from "@/components/app/AccountTransferDialog";
import { CategoryIcon } from "@/components/app/CategoryIcon";
import { PageHeader } from "@/components/app/PageHeader";
import { TransactionDialog } from "@/components/app/TransactionDialog";
import { MovementReportExport } from "@/components/app/Reports";
import { BankStatementImportDialog } from "@/components/app/BankStatementImportDialog";
import { ScrollReveal } from "@/components/app/ScrollReveal";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { firstName, useAccounts, useCategories, useCouple, useTransactions, type BankAccount, type Transaction } from "@/lib/data";
import { accountBalance, addDays, addMonths, brl, fromISO, occurrences, periodRange, statusLabel, todayISO, type Period } from "@/lib/finance";
import { useBalanceVisibility } from "@/hooks/use-balance-visibility";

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
  const [balancesHidden, setBalancesHidden] = useBalanceVisibility();
  const [per, setPer] = useState<Per>("m");
  const [selectedMonth, setSelectedMonth] = useState(() => todayISO().slice(0, 7));
  const [cat, setCat] = useState("");
  const [who, setWho] = useState("");
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => new Set());
  const [accountsExpanded, setAccountsExpanded] = useState(false);
  const [accountSheet, setAccountSheet] = useState<{ acc: BankAccount; balance: number } | "new" | null>(null);
  const [detail, setDetail] = useState<Transaction | null>(null);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [editingOccurrence, setEditingOccurrence] = useState<{ transactionId: string; occurrenceDate: string } | null>(null);
  const [seriesDel, setSeriesDel] = useState<Transaction | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [reportExportOpen, setReportExportOpen] = useState(false);
  const [statementImportOpen, setStatementImportOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);

  const [del, setDel] = useState<Transaction | null>(null);
  const [paying, setPaying] = useState(false);
  const [recurrenceActionSaving, setRecurrenceActionSaving] = useState(false);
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
  const recurringPreview = useMemo(() => {
    const end = per === "m"
      ? selectedMonthEnd
      : per === "future" || per === "all"
        ? addMonths(today, 12)
        : today;
    const after = per === "m" ? addDays(selectedMonthStart, -1) : today;
    return txs.flatMap((tx) => {
      if (!tx.is_recurring || !tx.recurrence_type) return [];
      return occurrences(tx, after, end)
        .filter((date) => date > tx.transaction_date && (per !== "m" || date >= selectedMonthStart))
        .map((date) => {
          const movedOccurrence = tx.recurrence_exceptions?.find((exception) => exception.action === "move" && exception.moved_to_date === date);
          const occurrenceDate = movedOccurrence?.occurrence_date ?? date;
          const override = tx.recurrence_overrides?.find((item) => item.occurrence_date === occurrenceDate);
          return {
            ...tx,
            ...(override ? {
              type: override.type,
              amount_cents: override.amount_cents,
              description: override.description,
              category_id: override.category_id,
              notes: override.notes,
              account_id: override.account_id,
              paid: override.paid,
            } : { paid: false }),
            id: "recurring-preview:" + tx.id + ":" + occurrenceDate,
            transaction_date: date,
          };
        });
    });
  }, [txs, today, per, selectedMonthStart, selectedMonthEnd]);

  const monthBalance = [...txs, ...recurringPreview]
    .filter((t) => !(t.is_recurring && t.recurrence_exceptions?.some((exception) => exception.action === "skip" && exception.occurrence_date === t.transaction_date)))
    .filter((t) => t.transaction_date >= selectedMonthStart && t.transaction_date <= selectedMonthEnd)
    .reduce((sum, t) => sum + (t.type === "income" ? t.amount_cents : -t.amount_cents), 0);

  const { data: accData, isLoading: accountsLoading, isError: accountsError } = useAccounts(couple?.coupleId);
  const accountBal = (a: BankAccount) => accountBalance(a, txs, accData?.adjustments ?? [], accData?.transfers ?? [], today, accData?.statements ?? [], accData?.contributions ?? []);
  const goalContributionsInMonth = (accData?.contributions ?? [])
    .filter((contribution) => contribution.contribution_date >= selectedMonthStart && contribution.contribution_date <= selectedMonthEnd)
    .reduce((sum, contribution) => sum + contribution.amount_cents, 0);
  const adjustedMonthBalance = monthBalance - goalContributionsInMonth;
  const accountName = (id: string | null) => { const a = id ? accData?.accounts.find((x) => x.id === id) : undefined; return a ? a.bank : "Não informada"; };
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
    return [...txs, ...recurringPreview].filter((t) => {
      if (t.is_recurring && t.recurrence_exceptions?.some((exception) => exception.action === "skip" && exception.occurrence_date === t.transaction_date)) return false;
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
  }, [txs, recurringPreview, cats, kind, cat, who, status, query, per, today, selectedMonthStart, selectedMonthEnd]);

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
    const isRecurringPreview = del.id.startsWith("recurring-preview:");
    const isRecurringBaseOccurrence = del.is_recurring && !isRecurringPreview;
    const isRecurringOccurrence = isRecurringPreview || isRecurringBaseOccurrence;
    const originalId = isRecurringPreview ? del.id.split(":")[1] : del.id;
    if (!originalId) { toast.error("Não foi possível identificar a movimentação."); return; }
    const occurrenceDate = isRecurringPreview ? (del.id.split(":")[2] ?? del.transaction_date) : del.transaction_date;
    if (isRecurringOccurrence && !couple?.coupleId) { toast.error("Não foi possível identificar o casal."); return; }
    const { error } = isRecurringOccurrence
      ? await supabase.from("recurrence_exceptions").upsert({ couple_id: couple!.coupleId, transaction_id: originalId, occurrence_date: occurrenceDate, action: "skip", moved_to_date: null }, { onConflict: "transaction_id,occurrence_date" })
      : await supabase.from("transactions").delete().eq("id", del.id);
    if (error) { toast.error("Não foi possível excluir"); return; }
    await qc.invalidateQueries({ queryKey: ["tx"] });
    toast.success(isRecurringOccurrence ? "Somente esta ocorrência foi excluída" : "Movimentação excluída");
    setDel(null);
    setDetail(null);
  };

  const removeSeries = async () => {
    if (!seriesDel || !seriesDel.is_recurring) return;
    const { error } = await supabase.from("transactions").delete().eq("id", seriesDel.id);
    if (error) { toast.error("Não foi possível excluir a recorrência."); return; }
    await qc.invalidateQueries({ queryKey: ["tx"] });
    toast.success("Recorrência e próximas ocorrências excluídas.");
    setSeriesDel(null);
    setDetail(null);
  };

  const anticipateOccurrence = async () => {
    if (!detail || !detail.id.startsWith("recurring-preview:") || !couple?.coupleId || recurrenceActionSaving) return;
    const originalId = detail.id.split(":")[1];
    if (!originalId) return;
    const occurrenceDate = detail.id.split(":")[2] ?? detail.transaction_date;
    setRecurrenceActionSaving(true);
    const { error } = await supabase.from("recurrence_exceptions").upsert({
      couple_id: couple.coupleId,
      transaction_id: originalId,
      occurrence_date: occurrenceDate,
      action: "move",
      moved_to_date: today,
    }, { onConflict: "transaction_id,occurrence_date" });
    setRecurrenceActionSaving(false);
    if (error) {
      toast.error("Não foi possível antecipar esta receita. Tente novamente.");
      return;
    }
    await qc.invalidateQueries({ queryKey: ["tx"] });
    setDetail(null);
    toast.success("Receita antecipada para hoje");
  };

  const markAsPaid = async () => {
    if (!detail || detail.type !== "expense" || detail.paid || paying) return;
    setPaying(true);
    const { error } = await supabase
      .from("transactions")
      .update({ paid: true })
      .eq("id", detail.id);
    setPaying(false);
    if (error) {
      toast.error("Não foi possível marcar esta despesa como paga. Tente novamente.");
      return;
    }
    setDetail({ ...detail, paid: true });
    await qc.invalidateQueries({ queryKey: ["tx"] });
    toast.success("Despesa marcada como paga!");
  };

  const transactionCard = (t: Transaction) => {
    const c = catOf(t.category_id);
    return (
      <button type="button"  onClick={() => setDetail(t)} className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-[18px] bg-card px-2.5 py-2.5 text-left transition-transform active:scale-[0.99] disabled:cursor-default disabled:active:scale-100 motion-reduce:transition-none motion-reduce:active:scale-100 sm:gap-3 sm:px-3">
        <CategoryIcon color={c?.color ?? "#7A7468"} path={c?.icon ?? ""} />
        <span className="min-w-0">
          <span title={t.description || c?.name} className="block truncate text-sm font-semibold text-foreground sm:text-base">{t.description || c?.name}</span>
          <span className="block truncate text-[11px] text-muted-foreground sm:text-[13px]">
            {dateLabel(t.transaction_date)} · {c?.name} · {nameOf(t.user_id)}
            {t.is_recurring ? (t.id.startsWith("recurring-preview:") ? " · ↻ Fixo previsto" : " · ↻ Fixo") : ""}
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
    <main className="mx-auto w-full app-w pb-24">
      <PageHeader eyebrow="HISTÓRICO" title="Movimentações" />
      {!isLoading && txs.length === 0 && (
        <section role="status" aria-label="Importar extrato bancário" className="mx-5 mt-3 rounded-2xl border border-brand/15 bg-card p-4 shadow-(--shadow-soft)">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand"><FileUp aria-hidden="true" className="size-5" /></span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-brand">Sabia que você pode importar seu extrato?</p>
              <p className="mt-1 text-sm text-muted-foreground">Envie um PDF do seu banco e o DUVORA organiza suas movimentações para você. Se ainda não tiver uma conta cadastrada, podemos criar uma durante a importação.</p>
              <button type="button" onClick={() => setStatementImportOpen(true)} className="mt-3 min-h-10 rounded-xl bg-brand px-4 text-sm font-bold text-primary-foreground transition-colors hover:bg-brand/90 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50">Importar extrato</button>
            </div>
          </div>
        </section>
      )}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-x-6">
      <div className="lg:col-start-2 lg:row-start-1 lg:flex lg:flex-col lg:gap-3 lg:[&>section]:mx-0 lg:[&>section]:mt-0">
      <section className="mx-5 mt-2 overflow-hidden rounded-2xl bg-card shadow-(--shadow-soft)" aria-label="Contas bancárias">
        <button type="button" aria-expanded={accountsExpanded} aria-controls="movement-bank-accounts" onClick={() => setAccountsExpanded((value) => !value)} className="flex min-h-12 w-full items-center justify-between px-4 text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50">
          <span className="text-[11px] font-bold tracking-[1.5px] text-muted-foreground">CONTAS BANCÁRIAS</span>
          <ChevronDown aria-hidden="true" className={"size-4 text-brand transition-transform duration-200 motion-reduce:transition-none " + (accountsExpanded ? "rotate-180" : "")} />
        </button>
        <div className="flex items-center justify-between border-t border-track px-4 py-2.5">
          <span className="min-w-0 text-xs font-semibold text-foreground sm:text-sm">Saldo acumulado</span>
          <span className="flex shrink-0 items-center gap-2">
            <button type="button" onClick={() => setBalancesHidden((value) => !value)} aria-pressed={balancesHidden} aria-label={balancesHidden ? "Mostrar saldos" : "Ocultar saldos"} title={balancesHidden ? "Mostrar saldos" : "Ocultar saldos"} className="grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-cream hover:text-brand focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50">
              {balancesHidden ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
            </button>
            <span className={"text-sm font-bold tabular-nums sm:text-base " + (monthBalance < 0 ? "text-expense-fg" : "text-income-fg")}>{balancesHidden ? "R$ ••••" : brl(adjustedMonthBalance)}</span>
          </span>
        </div>
        <div className="border-t border-track px-3 py-2">
          <button type="button" onClick={() => setTransferOpen(true)} disabled={(accData?.accounts ?? []).filter((account) => !account.archived_at).length < 2} className="flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-brand/8 px-3 text-sm font-semibold text-brand transition-colors hover:bg-brand/15 disabled:cursor-not-allowed disabled:opacity-50" title="Cadastre pelo menos duas contas ativas para transferir">
            <ArrowLeftRight aria-hidden="true" className="size-4" /> Transferir entre contas
          </button>
        </div>
        {accountsExpanded && <div id="movement-bank-accounts" className="border-t border-track px-3 py-3">
          <div className="flex flex-wrap items-start gap-3">
            {(accData?.accounts ?? []).filter((account) => !account.archived_at).map((account) => {
              const initials = account.bank.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
              const bankColors: Record<string, string> = { "Nubank": "#820AD1", "Itaú": "#EC7000", "Bradesco": "#CC092F", "Banco do Brasil": "#F8D117", "Caixa": "#005CA9", "Santander": "#EC0000", "Inter": "#FF7A00", "C6 Bank": "#222222", "PicPay": "#21C25E", "Mercado Pago": "#009EE3" };
              const bankColor = bankColors[account.bank] ?? "#527C68";
              const balance = accountBal(account);
              return <button key={account.id} type="button" aria-haspopup="dialog" onClick={() => setAccountSheet({ acc: account, balance })} aria-label={"Ver e editar conta: " + account.bank + (balancesHidden ? ", saldo oculto" : ", saldo " + brl(balance))} className="flex min-w-[64px] flex-col items-center gap-1.5 rounded-xl px-2 py-1 text-center transition-colors hover:bg-cream focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50">
                <span className="flex size-11 items-center justify-center rounded-full text-sm font-bold text-white" style={{ backgroundColor: bankColor }}>{initials}</span>
                <span className="flex flex-col items-center gap-0.5">
                  <span className="max-w-[76px] truncate text-[10px] font-semibold text-foreground">{account.bank}</span>
                  <span className={"whitespace-nowrap text-[10px] font-bold tabular-nums " + (balance < 0 ? "text-expense-fg" : "text-income-fg")}>{balancesHidden ? "R$ ••••" : brl(balance)}</span>
                </span>
              </button>;
            })}
            <button type="button" aria-haspopup="dialog" onClick={() => setAccountSheet("new")} aria-label="Cadastrar novo banco" title="Adicionar banco" className="flex min-w-[64px] flex-col items-center gap-1.5 rounded-xl px-2 py-1 text-center transition-colors hover:bg-cream focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50">
              <span className="flex size-11 items-center justify-center rounded-full border border-dashed border-brand/50 text-brand"><Plus aria-hidden="true" className="size-5" /></span>
              <span className="text-[10px] font-semibold text-brand">Adicionar</span>
            </button>
          </div>
          {(accData?.accounts ?? []).filter((account) => !account.archived_at).length === 0 && <p className="px-1 pb-2 text-xs text-muted-foreground">Nenhuma conta cadastrada. Toque em Adicionar para começar.</p>}
        </div>}
      </section>
      <section aria-label="Navegação por mês" className="mx-5 mt-2 flex min-h-[72px] items-center justify-between gap-2 rounded-3xl bg-card px-2 py-2 shadow-(--shadow-float)">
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

      <section aria-label="Ações das movimentações" className="mx-5 mt-2">
        <div className="flex items-center gap-3">
          <button type="button" aria-label={searchOpen ? "Fechar pesquisa" : "Pesquisar movimentações"} aria-expanded={searchOpen} onClick={() => setSearchOpen((open) => !open)} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#F1F2EF] text-[#242824] transition-colors hover:bg-[#E8EAE6] active:scale-95 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40">
            {searchOpen ? <X aria-hidden="true" className="size-[18px]" strokeWidth={1.8} /> : <Search aria-hidden="true" className="size-[18px]" strokeWidth={1.8} />}
          </button>
          <button type="button" aria-label="Abrir filtros" aria-expanded={filtersOpen} aria-controls="history-filters" onClick={() => setFiltersOpen((open) => !open)} className={"inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40 " + (hasFilters ? "bg-brand/10 text-brand" : "bg-[#F1F2EF] text-[#242824] hover:bg-[#E8EAE6]")}>
            <SlidersHorizontal aria-hidden="true" className="size-[17px]" strokeWidth={1.8} /> Filtros
            {hasFilters && <span className="size-1.5 rounded-full bg-brand" aria-label="Filtros ativos" />}
          </button>
          <button type="button" aria-label="Importar extrato PDF" title="Importar extrato bancário" onClick={() => setStatementImportOpen(true)} className="ml-auto flex size-11 shrink-0 items-center justify-center rounded-full bg-[#F1F2EF] text-[#242824] transition-colors hover:bg-[#E8EAE6] active:scale-95 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40">
            <FileUp aria-hidden="true" className="size-[18px]" strokeWidth={1.8} />
          </button>
          <button type="button" aria-label="Exportar movimentações em CSV" title="Exportar movimentações" onClick={() => setReportExportOpen(true)} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#F1F2EF] text-[#242824] transition-colors hover:bg-[#E8EAE6] active:scale-95 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40">
            <Download aria-hidden="true" className="size-[18px]" strokeWidth={1.8} />
          </button>
        </div>
        {searchOpen && <label className="relative mt-3 block"><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input autoFocus aria-label="Buscar movimentações" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar movimentação" className="min-h-11 w-full min-w-0 rounded-2xl bg-[#F1F2EF] pl-10 pr-3 text-sm text-foreground outline-hidden placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-brand/40" /></label>}
        {filtersOpen && <div id="history-filters" className="mt-3 flex flex-col gap-2 rounded-2xl bg-card p-3 shadow-(--shadow-soft)">
          <div className="flex rounded-2xl bg-cream p-1">{([["all", "Todas"], ["expense", "Despesas"], ["income", "Receitas"]] as [Kind, string][]).map(([k, label]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={"min-h-10 min-w-0 flex-1 rounded-xl px-1 text-xs font-semibold sm:text-[15px] " + (kind === k ? "bg-brand text-primary-foreground" : "text-muted-foreground")}>{label}</button>)}</div>
          <div className="grid grid-cols-2 gap-2">
            <select aria-label="Período" value={per} onChange={(e) => setPer(e.target.value as Per)} className={sel}><option value="all">Todo período</option><option value="d">Hoje</option><option value="w">Semana</option><option value="m">Mês selecionado</option><option value="a">Ano</option><option value="future">Programadas</option></select>
            <select aria-label="Categoria" value={cat} onChange={(e) => setCat(e.target.value)} className={sel}><option value="">Categorias</option>{cats.filter((c) => kind === "all" || c.type === kind).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
            <select aria-label="Responsável" value={who} onChange={(e) => setWho(e.target.value)} className={sel}><option value="">Todos os responsáveis</option>{couple && <option value={couple.userId}>Você</option>}{couple?.partner && <option value={couple.partner.id}>{firstName(couple.partner)}</option>}</select>
            <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)} className={sel}><option value="all">Todos os status</option><option value="pending">Pendentes</option><option value="paid">Pagos/recebidos</option></select>
          </div>
          {hasFilters && <button type="button" onClick={clearFilters} className="min-h-10 self-start rounded-xl px-2 text-xs font-semibold text-brand">Limpar filtros</button>}
        </div>}
      </section>
      </div>

      <div className="lg:col-start-1 lg:row-start-1">
      {!isLoading && months.length > 0 && (
        <div className="mx-5 mt-3 flex items-center justify-between gap-2 px-1 text-xs text-muted-foreground" aria-live="polite">
          <span>{entries.length} {entries.length === 1 ? "item encontrado" : "itens encontrados"}</span>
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
                {rows.map((entry, rowIndex) => entry.kind === "single" ? (
                  <li key={entry.id}><ScrollReveal delay={Math.min(rowIndex * 70, 420)}>{transactionCard(entry.tx)}</ScrollReveal></li>
                ) : (
                  <li key={entry.id}>
                    <ScrollReveal delay={Math.min(rowIndex * 70, 420)}>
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
                    </ScrollReveal>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      </div>
      </div>
      </div>

      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="flex max-h-[92dvh] flex-col gap-2 overflow-hidden rounded-[28px] border-0 bg-brand/10 p-3 pt-10 shadow-(--shadow-float) sm:max-w-[430px] sm:p-4 sm:pt-10">
          {detail && (
            <div className="flex max-h-[calc(92dvh-56px)] min-h-0 flex-col">
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="relative overflow-hidden rounded-2xl bg-card shadow-(--shadow-soft)">
                <button
                  type="button"
                  aria-label="Fechar detalhes"
                  title="Fechar"
                  onClick={() => setDetail(null)}
                  className="absolute right-3 top-3 z-10 flex size-8 items-center justify-center rounded-full bg-cream text-muted-foreground transition-colors hover:bg-brand/10 hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50"
                >
                  <X aria-hidden="true" className="size-4" />
                </button>
                <svg aria-hidden="true" viewBox="0 0 240 12" preserveAspectRatio="none" className="block h-3 w-full text-card">
                  <path d="M0 12 L12 0 L24 12 L36 0 L48 12 L60 0 L72 12 L84 0 L96 12 L108 0 L120 12 L132 0 L144 12 L156 0 L168 12 L180 0 L192 12 L204 0 L216 12 L228 0 L240 12 L240 12 H0 Z" fill="currentColor" />
                </svg>
                <div className="px-5 pb-4 pt-3">
                  <DialogHeader className="items-center space-y-1 text-center">
                    <span className="text-[10px] font-bold tracking-[3px] text-brand">DUVORA</span>
                    <DialogDescription className="text-xs font-medium uppercase tracking-[1.5px]">
                      {detail.type === "expense" ? "Despesa registrada" : "Receita registrada"}
                    </DialogDescription>
                  </DialogHeader>

                  <div className="mt-4 flex flex-col items-center text-center">
                    <CategoryIcon color={catOf(detail.category_id)?.color ?? "#7A7468"} path={catOf(detail.category_id)?.icon ?? ""} />
                    <p className="mt-2 max-w-full break-words font-serif text-xl text-foreground">
                      {detail.description || catOf(detail.category_id)?.name || "Lançamento"}
                    </p>
                    <span className={"mt-2 rounded-full px-3 py-1 text-xs font-bold " + (detail.paid ? "bg-income-bg text-income-fg" : "bg-cream text-muted-foreground")}>
                      {statusLabel(detail.type, detail.paid)}
                    </span>
                  </div>
                </div>

                <div className="mx-5 border-t-2 border-dashed border-track" />

                <dl className="flex flex-col gap-3 px-5 py-4 text-sm">
                  {[
                    ["Data", fromISO(detail.transaction_date).toLocaleDateString("pt-BR")],
                    ["Categoria", catOf(detail.category_id)?.name ?? "Outros"],
                    ["Tipo", detail.installment_total ? "Parcela " + detail.installment_number + "/" + detail.installment_total : detail.recurrence_type === "weekly" ? "Fixo · toda semana" : detail.recurrence_type === "monthly" ? "Fixo · todo mês" : "Único"],
                    ["Conta", accountName(detail.account_id)],
                    ["Lançado por", nameOf(detail.user_id)],
                  ].map(([label, value]) => (
                    <div key={label} className="grid grid-cols-[minmax(74px,0.7fr)_minmax(0,1fr)] gap-3">
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="min-w-0 break-words text-right font-medium text-foreground">{value}</dd>
                    </div>
                  ))}
                  {detail.notes && (
                    <div className="border-t border-dashed border-track pt-3">
                      <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Observações</dt>
                      <dd className="mt-1 min-w-0 whitespace-pre-wrap break-words text-foreground">{detail.notes}</dd>
                    </div>
                  )}
                </dl>

                <div className="mx-5 border-t-2 border-dashed border-track" />
                <div className="flex items-end justify-between gap-3 px-5 py-4">
                  <div>
                    <p className="text-[10px] font-bold tracking-[2px] text-muted-foreground">TOTAL</p>
                    <p className="mt-1 text-xs text-muted-foreground">Valor do lançamento</p>
                  </div>
                  <p className={"whitespace-nowrap font-serif text-2xl tabular-nums " + (detail.type === "expense" ? "text-expense-fg" : "text-income-fg")}>
                    {detail.type === "expense" ? "−" : "+"}{brl(detail.amount_cents)}
                  </p>
                </div>
                <svg aria-hidden="true" viewBox="0 0 240 12" preserveAspectRatio="none" className="block h-3 w-full text-card">
                  <path d="M0 0 L12 12 L24 0 L36 12 L48 0 L60 12 L72 0 L84 12 L96 0 L108 12 L120 0 L132 12 L144 0 L156 12 L168 0 L180 12 L192 0 L204 12 L216 0 L228 12 L240 0 L240 0 H0 Z" fill="currentColor" />
                </svg>
              </div>

              </div>
              <div className="sticky bottom-0 z-20 -mx-1 mt-2 grid shrink-0 grid-cols-2 gap-2 border-t border-brand/15 bg-brand/10 px-1 pb-1 pt-3">
              {detail.id.startsWith("recurring-preview:") ? (
                <div className="contents">
                  <button type="button" onClick={() => { setEditing(detail); setEditingOccurrence({ transactionId: detail.id.split(":")[1]!, occurrenceDate: detail.id.split(":")[2] ?? detail.transaction_date }); setDetail(null); setEditOpen(true); }} className="min-h-12 rounded-xl bg-brand px-2 text-sm font-bold text-primary-foreground shadow-sm transition-colors hover:bg-brand/90 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50">
                    Editar
                  </button>
                  <button type="button" onClick={() => setDel(detail)} className="min-h-12 rounded-xl border-2 border-expense-fg bg-card px-2 text-sm font-bold text-expense-fg transition-colors hover:bg-expense-bg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-expense-fg/50">
                    Excluir ocorrência
                  </button>
                  {detail.type === "income" && (
                    <button type="button" onClick={anticipateOccurrence} disabled={recurrenceActionSaving} className="col-span-2 min-h-11 rounded-xl border border-brand bg-card px-2 text-sm font-bold text-brand transition-colors hover:bg-brand/15 disabled:opacity-60 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50">
                      {recurrenceActionSaving ? "Salvando..." : "Antecipar para hoje"}
                    </button>
                  )}
                  <button type="button" onClick={() => { const original = txs.find((tx) => tx.id === detail.id.split(":")[1]); if (original) setSeriesDel(original); }} className="col-span-2 justify-self-center py-1 text-xs font-medium text-expense-fg underline-offset-4 transition-colors hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-expense-fg/50">
                    Excluir lançamento e todas as outras ocorrências
                  </button>
                </div>
              ) : (
                <div className="contents">
                  {!detail.is_recurring && (
                    <button type="button" onClick={() => setDel(detail)} className="min-h-12 rounded-xl border-2 border-expense-fg bg-card px-2 text-sm font-bold text-expense-fg transition-colors hover:bg-expense-bg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-expense-fg/50">
                      Excluir
                    </button>
                  )}
                  <button type="button" onClick={() => { setEditing(detail); setEditingOccurrence(null); setDetail(null); setEditOpen(true); }} className="min-h-12 rounded-xl bg-brand px-2 text-sm font-bold text-primary-foreground shadow-sm transition-colors hover:bg-brand/90 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50">
                    Editar
                  </button>
                  {detail.is_recurring && (
                    <>
                      <button type="button" onClick={() => setDel(detail)} className="min-h-12 rounded-xl border-2 border-expense-fg bg-card px-2 text-sm font-bold text-expense-fg transition-colors hover:bg-expense-bg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-expense-fg/50">
                        Excluir ocorrência
                      </button>
                      <button type="button" onClick={() => setSeriesDel(detail)} className="col-span-2 justify-self-center py-1 text-xs font-medium text-expense-fg underline-offset-4 transition-colors hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-expense-fg/50">
                        Excluir lançamento e todas as outras ocorrências
                      </button>
                    </>
                  )}
                  {detail.type === "expense" && !detail.paid && (
                    <button type="button" onClick={markAsPaid} disabled={paying} className="col-span-2 min-h-11 rounded-xl border-2 border-income-fg bg-income-bg px-2 text-sm font-bold text-income-fg transition-colors hover:bg-income-bg/80 disabled:opacity-60 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-income-fg/50">
                      {paying ? "Salvando..." : "Pagar"}
                    </button>
                  )}
                </div>
              )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {createPortal(
        <div
          className="fab-wrap"
        >
          <button
            type="button"
            aria-label="Novo lançamento"
            aria-haspopup="dialog"
            aria-expanded={editOpen && !editing}
            title="Novo lançamento"
            onClick={() => { setEditing(null); setEditingOccurrence(null); setEditOpen(true); }}
            className="pointer-events-auto ml-auto flex size-14 shrink-0 items-center justify-center rounded-full bg-brand-mint text-brand shadow-(--shadow-fab) transition-transform duration-150 hover:scale-[1.02] active:scale-[0.96] motion-reduce:transition-none motion-reduce:hover:scale-100 motion-reduce:active:scale-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50"
          >
            <Plus aria-hidden="true" className="size-6" strokeWidth={2.5} />
          </button>
        </div>,
        document.body,
      )}

      {reportExportOpen && <MovementReportExport onClose={() => setReportExportOpen(false)} />}
      {statementImportOpen && couple && (
        <BankStatementImportDialog
          open={statementImportOpen}
          onOpenChange={setStatementImportOpen}
          accounts={accData?.accounts ?? []}
          owners={[{ id: couple.me.id, name: couple.me.name }, ...(couple.partner ? [{ id: couple.partner.id, name: couple.partner.name }] : [])]}
          coupleId={couple.coupleId}
          currentUserId={couple.userId}
          accountsLoading={accountsLoading}
          accountsError={accountsError}
          categories={cats}
          transactions={txs}
          onImported={() => {
            void qc.invalidateQueries({ queryKey: ["tx"] });
            void qc.invalidateQueries({ queryKey: ["accounts"] });
          }}
        />
      )}

      <TransactionDialog open={editOpen} onOpenChange={(open) => { setEditOpen(open); if (!open) { setEditing(null); setEditingOccurrence(null); } }} initialType={kind === "income" ? "income" : "expense"} editing={editing} editingOccurrence={editingOccurrence} />

      {couple && <AccountTransferDialog
        open={transferOpen}
        onOpenChange={setTransferOpen}
        accounts={accData?.accounts ?? []}
        balances={Object.fromEntries((accData?.accounts ?? []).map((account) => [account.id, accountBal(account)]))}
        userId={couple.userId}
        onDone={() => { void qc.invalidateQueries({ queryKey: ["accounts"] }); }}
      />}

      <Sheet open={!!accountSheet} onOpenChange={(o) => !o && setAccountSheet(null)}>
        <SheetContent side="bottom" className="mx-auto max-h-[92dvh] max-w-[480px] overflow-y-auto rounded-t-3xl bg-cream">
          {accountSheet === "new" && <AccountForm onDone={() => setAccountSheet(null)} />}
          {accountSheet && accountSheet !== "new" && <AccountForm acc={accountSheet.acc} balance={accountSheet.balance} onDone={() => setAccountSheet(null)} />}
        </SheetContent>
      </Sheet>

      <AlertDialog open={!!del} onOpenChange={(o) => !o && setDel(null)}>
        <AlertDialogContent className="rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>{del?.id.startsWith("recurring-preview:") || del?.is_recurring ? "Excluir somente esta ocorrência?" : "Excluir movimentação?"}</AlertDialogTitle>
            <AlertDialogDescription>{del && (del.id.startsWith("recurring-preview:") || del.is_recurring ? del.description + " — " + brl(del.amount_cents) + ". Somente esta ocorrência será cancelada; as demais semanas e meses permanecem iguais." : del.description + " — " + brl(del.amount_cents) + ". Essa ação não pode ser desfeita.")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={remove} className="bg-expense-fg text-white hover:bg-expense-fg/90">{del?.id.startsWith("recurring-preview:") || del?.is_recurring ? "Excluir ocorrência" : "Excluir"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!seriesDel} onOpenChange={(o) => !o && setSeriesDel(null)}>
        <AlertDialogContent className="rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir lançamento fixo?</AlertDialogTitle>
            <AlertDialogDescription>
              {seriesDel && `“${seriesDel.description}” será removido junto com todas as próximas ocorrências e alterações individuais. Esta ação não pode ser desfeita.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Manter lançamento</AlertDialogCancel>
            <AlertDialogAction onClick={removeSeries} className="bg-expense-fg text-white hover:bg-expense-fg/90">Excluir toda a recorrência</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}