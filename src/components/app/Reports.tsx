import { useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, CircleDollarSign, Download, FileText, TrendingDown, TrendingUp } from "lucide-react";
import { PageHeader } from "@/components/app/PageHeader";
import { CategoryIcon } from "@/components/app/CategoryIcon";
import { Logo } from "@/components/app/Logo";
import { TransactionDialog } from "@/components/app/TransactionDialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useCategories, useCouple, useTransactions, type Transaction } from "@/lib/data";
import { addDays, addMonths, byCategory, brl, forecast, fromISO, toISO, todayISO, totals } from "@/lib/finance";

type View = "general" | "projection";
type ReportPeriod = "month" | "quarter" | "year";
type SpendingPace = "current" | "less" | "more";
type Horizon = 3 | 6 | 12;
type CategoryRow = { id: string; name: string; color: string; icon: string; cents: number; percent: number };

const PERIODS: { value: ReportPeriod; label: string }[] = [
  { value: "month", label: "Mês" }, { value: "quarter", label: "Trimestre" }, { value: "year", label: "Ano" },
];
const HORIZONS: Horizon[] = [3, 6, 12];
const PACE_OPTIONS: { value: SpendingPace; label: string; Icon: typeof TrendingUp }[] = [
  { value: "current", label: "Mantendo o ritmo", Icon: CircleDollarSign },
  { value: "less", label: "Gastar 10% menos", Icon: TrendingDown },
  { value: "more", label: "Gastar 10% mais", Icon: TrendingUp },
];
const CIRCUMFERENCE = 2 * Math.PI * 58;

function periodRange(period: ReportPeriod, today: string, offset: number): [string, string, string] {
  const monthsPerStep = period === "month" ? 1 : period === "quarter" ? 3 : 12;
  const date = fromISO(addMonths(today, Math.min(0, offset) * monthsPerStep));
  let from: string;
  let end: string;
  let label: string;

  if (period === "month") {
    from = toISO(new Date(date.getFullYear(), date.getMonth(), 1));
    end = toISO(new Date(date.getFullYear(), date.getMonth() + 1, 0));
    label = date.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    label = label.charAt(0).toLocaleUpperCase("pt-BR") + label.slice(1);
  } else if (period === "quarter") {
    const quarter = Math.floor(date.getMonth() / 3);
    from = toISO(new Date(date.getFullYear(), quarter * 3, 1));
    end = toISO(new Date(date.getFullYear(), quarter * 3 + 3, 0));
    label = (quarter + 1) + "º trimestre de " + date.getFullYear();
  } else {
    from = date.getFullYear() + "-01-01";
    end = date.getFullYear() + "-12-31";
    label = String(date.getFullYear());
  }

  return [from, offset >= 0 ? today : end, label];
}

function chartGeometry(series: { key: SpendingPace; values: number[] }[]) {
  const width = 360, height = 190, bottom = 150, top = 20, left = 68, right = 346;
  const allValues = series.flatMap((item) => item.values);
  const minValue = Math.min(...allValues);
  const maxValue = Math.max(...allValues);
  const pad = (maxValue - minValue) * 0.18 || Math.max(Math.abs(maxValue) * 0.1, 1);
  const low = minValue - pad, high = maxValue + pad;
  const paths = series.map((item) => {
    const coords = item.values.map((value, index) => {
      const x = left + (right - left) * index / Math.max(1, item.values.length - 1);
      const y = bottom - (value - low) / Math.max(1, high - low) * (bottom - top);
      return { x, y, value };
    });
    const line = coords.reduce((path, point, index) => {
      if (index === 0) return "M " + point.x.toFixed(1) + " " + point.y.toFixed(1);
      const previous = coords[index - 1]!;
      const midX = (previous.x + point.x) / 2;
      return path + " C " + midX.toFixed(1) + " " + previous.y.toFixed(1) + ", " +
        midX.toFixed(1) + " " + point.y.toFixed(1) + ", " + point.x.toFixed(1) + " " + point.y.toFixed(1);
    }, "");
    return { key: item.key, coords, line };
  });
  const grid = [0, 1, 2, 3].map((step) => ({
    y: top + (bottom - top) * step / 3,
    value: high - (high - low) * step / 3,
  }));
  return { paths, width, height, grid };
}

function getCategoryRows(txs: Transaction[], type: "expense" | "income", categories: ReturnType<typeof useCategories>["data"], totalCents: number): CategoryRow[] {
  return byCategory(txs, type).map((row) => {
    const category = categories?.find((item) => item.id === row.category_id);
    return {
      id: row.category_id,
      name: category?.name ?? "Outros",
      color: category?.color ?? "#7A7468",
      icon: category?.icon ?? "",
      cents: row.cents,
      percent: totalCents > 0 ? Math.round(row.cents / totalCents * 100) : 0,
    };
  });
}

export function Reports({ exportOnly = false, onCloseExport }: { exportOnly?: boolean; onCloseExport?: () => void }) {
  const { data: couple } = useCouple();
  const { data: categories = [] } = useCategories();
  const { data: txs = [], isLoading, isError } = useTransactions(couple?.coupleId);
  const [view, setView] = useState<View>("general");
  const [period, setPeriod] = useState<ReportPeriod>("month");
  const [periodOffset, setPeriodOffset] = useState(0);
  const [categoryType, setCategoryType] = useState<"expense" | "income">("expense");
  const [pace, setPace] = useState<SpendingPace>("current");
  const [horizon, setHorizon] = useState<Horizon>(6);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(() => exportOnly || new URLSearchParams(window.location.search).get("abrirExportacao") === "1");
  const printingExport = useRef(false);
  const [exportScope, setExportScope] = useState<"personal" | "couple">("couple");
  const today = todayISO();

  const summary = useMemo(() => {
    const [from, to, label] = periodRange(period, today, periodOffset);
    const list = txs.filter((tx) => tx.transaction_date >= from && tx.transaction_date <= to);
    const amounts = totals(list);
    const categoryTotal = categoryType === "expense" ? amounts.expense : amounts.income;
    return {
      label, amounts,
      savingsPercent: amounts.income > 0 ? Math.round(amounts.balance / amounts.income * 100) : 0,
      rows: getCategoryRows(list, categoryType, categories, categoryTotal),
      categoryTotal,
    };
  }, [txs, categories, period, periodOffset, today, categoryType]);

  const spendingHistory = useMemo(() => {
    const monthStart = today.slice(0, 7) + "-01";
    const historyStart = addMonths(monthStart, -3);
    const historyEnd = addDays(monthStart, -1);
    const history = txs.filter((tx) => tx.transaction_date >= historyStart && tx.transaction_date <= historyEnd);
    const observedMonths = new Set(history.filter((tx) => tx.type === "expense").map((tx) => tx.transaction_date.slice(0, 7))).size;
    const historicalExpenses = history.reduce((sum, tx) => sum + (tx.type === "expense" ? tx.amount_cents : 0), 0);
    const historicalMonthlyAverage = historicalExpenses / 3;
    const currentMonthExpenses = txs.reduce((sum, tx) => (
      tx.type === "expense" && tx.transaction_date >= monthStart && tx.transaction_date <= today
        ? sum + tx.amount_cents
        : sum
    ), 0);
    const currentMonthDays = fromISO(today).getDate();
    const daysInMonth = new Date(fromISO(today).getFullYear(), fromISO(today).getMonth() + 1, 0).getDate();
    const currentMonthEstimate = currentMonthDays > 0 ? currentMonthExpenses * daysInMonth / currentMonthDays : 0;
    return {
      monthlyAverage: historicalMonthlyAverage > 0 ? historicalMonthlyAverage : currentMonthEstimate,
      observedMonths,
      hasExpenseBasis: historicalExpenses > 0 || currentMonthExpenses > 0,
    };
  }, [txs, today]);

  const projection = useMemo(() => {
    const endDate = addMonths(today, horizon);
    const daysToEnd = Math.round((fromISO(endDate).getTime() - fromISO(today).getTime()) / 86_400_000);
    const overall = forecast(txs, today, daysToEnd);
    const points = Array.from({ length: horizon + 1 }, (_, month) => {
      const pointDate = addMonths(today, month);
      const days = Math.round((fromISO(pointDate).getTime() - fromISO(today).getTime()) / 86_400_000);
      const baseline = forecast(txs, today, days).projected;
      const adjustment = spendingHistory.monthlyAverage * 0.1 * month;
      return {
        month,
        current: baseline,
        less: baseline + adjustment,
        more: baseline - adjustment,
      };
    });
    return {
      current: overall.current,
      scenarios: {
        current: overall.projected,
        less: overall.projected + spendingHistory.monthlyAverage * 0.1 * horizon,
        more: overall.projected - spendingHistory.monthlyAverage * 0.1 * horizon,
      },
      projected: pace === "less"
        ? overall.projected + spendingHistory.monthlyAverage * 0.1 * horizon
        : pace === "more"
          ? overall.projected - spendingHistory.monthlyAverage * 0.1 * horizon
          : overall.projected,
      items: overall.items,
      endDate,
      points,
    };
  }, [txs, today, horizon, pace, spendingHistory]);

  const geometry = useMemo(() => chartGeometry(
    (["current", "less", "more"] as const).map((key) => ({
      key,
      values: projection.points.map((point) => point[key]),
    })),
  ), [projection.points]);
  const menuMonth = fromISO(projection.endDate).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const formattedEndMonth = menuMonth.charAt(0).toLocaleUpperCase("pt-BR") + menuMonth.slice(1);

  const reportMonthStart = toISO(new Date(fromISO(today).getFullYear(), fromISO(today).getMonth(), 1));
  const reportMonthEnd = toISO(new Date(fromISO(today).getFullYear(), fromISO(today).getMonth() + 1, 0));
  const reportMonthLabel = fromISO(today).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const reportTransactions = txs
    .filter((tx) => tx.transaction_date >= reportMonthStart && tx.transaction_date <= reportMonthEnd)
    .filter((tx) => exportScope === "couple" || tx.user_id === couple?.userId)
    .sort((a, b) => a.transaction_date.localeCompare(b.transaction_date) || a.created_at.localeCompare(b.created_at));
  const reportTotals = totals(reportTransactions);
  const reportPaid = reportTransactions.filter((tx) => tx.paid);
  const reportPending = reportTransactions.filter((tx) => !tx.paid);
  const reportCategories = (["expense", "income"] as const).flatMap((kind) => {
    const total = kind === "expense" ? reportTotals.expense : reportTotals.income;
    return byCategory(reportTransactions, kind).map((row) => ({
      id: kind + "-" + row.category_id,
      name: categories.find((category) => category.id === row.category_id)?.name ?? "Outros",
      kind,
      cents: row.cents,
      percent: total > 0 ? Math.round(row.cents / total * 100) : 0,
    }));
  });
  const dailyReport = Array.from({ length: fromISO(reportMonthEnd).getDate() }, (_, index) => {
    const date = toISO(new Date(fromISO(today).getFullYear(), fromISO(today).getMonth(), index + 1));
    const dayRows = reportTransactions.filter((tx) => tx.transaction_date === date);
    return {
      day: index + 1,
      income: dayRows.reduce((sum, tx) => sum + (tx.type === "income" ? tx.amount_cents : 0), 0),
      expense: dayRows.reduce((sum, tx) => sum + (tx.type === "expense" ? tx.amount_cents : 0), 0),
    };
  });
  const dailyMax = Math.max(1, ...dailyReport.flatMap((day) => [day.income, day.expense]));
  const reportCategoryMax = Math.max(1, ...reportCategories.map((row) => row.cents));
  const previousMonthStart = toISO(new Date(fromISO(today).getFullYear(), fromISO(today).getMonth() - 1, 1));
  const previousMonthEnd = toISO(new Date(fromISO(today).getFullYear(), fromISO(today).getMonth(), 0));
  const previousMonthTransactions = txs
    .filter((tx) => tx.transaction_date >= previousMonthStart && tx.transaction_date <= previousMonthEnd)
    .filter((tx) => exportScope === "couple" || tx.user_id === couple?.userId);
  const previousMonthTotals = totals(previousMonthTransactions);
  const expenseChange = previousMonthTotals.expense > 0
    ? Math.round((reportTotals.expense - previousMonthTotals.expense) / previousMonthTotals.expense * 100)
    : null;
  const topExpense = reportCategories.filter((row) => row.kind === "expense").sort((a, b) => b.cents - a.cents)[0];
  const topExpenseShare = topExpense && reportTotals.expense > 0 ? Math.round(topExpense.cents / reportTotals.expense * 100) : 0;
  const reportSavingsRate = reportTotals.income > 0 ? Math.round(reportTotals.balance / reportTotals.income * 100) : null;
  const reportInsights = [
    topExpense ? { title: "Principal concentração", text: `${topExpense.name} representa ${topExpenseShare}% das despesas do período.`, tone: "neutral" } : null,
    expenseChange !== null ? { title: "Variação das despesas", text: `As despesas ${expenseChange > 0 ? "aumentaram" : expenseChange < 0 ? "diminuíram" : "permaneceram estáveis"} ${Math.abs(expenseChange)}% em relação ao mês anterior.`, tone: expenseChange > 0 ? "warning" : "positive" } : null,
    reportSavingsRate !== null ? { title: "Taxa de economia", text: reportSavingsRate >= 0 ? `${reportSavingsRate}% da receita permaneceu após as despesas registradas.` : `As despesas superaram as receitas em ${Math.abs(reportSavingsRate)}% da receita registrada.`, tone: reportSavingsRate >= 0 ? "positive" : "warning" } : null,
    reportPending.length ? { title: "Atenção aos pendentes", text: `${reportPending.length} lançamento(s) ainda estão pendentes, somando ${brl(reportPending.reduce((sum, tx) => sum + tx.amount_cents, 0))}.`, tone: "warning" } : null,
  ].filter((item): item is { title: string; text: string; tone: string } => Boolean(item)).slice(0, 3);
  const comparisonRows = (["expense", "income"] as const).flatMap((kind) => {
    const currentRows = byCategory(reportTransactions, kind);
    const previousRows = byCategory(previousMonthTransactions, kind);
    const ids = new Set([...currentRows, ...previousRows].map((row) => row.category_id));
    return [...ids].map((id) => {
      const current = currentRows.find((row) => row.category_id === id)?.cents ?? 0;
      const previous = previousRows.find((row) => row.category_id === id)?.cents ?? 0;
      return { id: kind + "-" + id, name: categories.find((category) => category.id === id)?.name ?? "Outros", kind, current, previous, variance: current - previous };
    });
  }).sort((a, b) => b.current - a.current).slice(0, 10);
  const reportExportTitle = `Relatório financeiro - ${reportMonthLabel} - DUVORA`;
  const exportPdf = () => {
    printingExport.current = true;
    setExportOpen(false);
    const previousTitle = document.title;
    document.title = reportExportTitle;
    const restoreTitle = () => {
      document.title = previousTitle;
      window.removeEventListener("afterprint", restoreTitle);
      if (exportOnly) onCloseExport?.();
    };
    window.addEventListener("afterprint", restoreTitle);
    window.setTimeout(() => window.print(), 180);
  };

  return (
    <main className="mx-auto w-full app-w pb-5">
      <div className={exportOnly ? "hidden" : ""}>
      <PageHeader eyebrow="PLANEJAMENTO" title="Relatórios">
        <div className="flex w-full flex-wrap items-center justify-center gap-3 lg:justify-start">
          <p className="text-sm text-brand-soft lg:text-muted-foreground">Resultados do período e próximos passos.</p>
        </div>
      </PageHeader>

      <div role="tablist" aria-label="Tipo de relatório" className="relative mx-5 -mt-5 grid grid-cols-2 rounded-2xl bg-card p-1 shadow-(--shadow-float) lg:mt-0 lg:max-w-md">
        <div aria-hidden="true" className={"absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-xl bg-brand transition-transform duration-200 ease-[cubic-bezier(0.77,0,0.175,1)] motion-reduce:transition-none " + (view === "projection" ? "translate-x-full" : "")} />
        <button type="button" role="tab" aria-selected={view === "general"} onClick={() => setView("general")} className={"relative z-10 min-h-11 rounded-xl text-sm font-semibold transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40 " + (view === "general" ? "text-primary-foreground" : "text-foreground")}>Geral</button>
        <button type="button" role="tab" aria-selected={view === "projection"} onClick={() => setView("projection")} className={"relative z-10 min-h-11 rounded-xl text-sm font-semibold transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40 " + (view === "projection" ? "text-primary-foreground" : "text-foreground")}>Projeção</button>
      </div>

      {isLoading ? (
        <p className="px-5 py-10 text-center text-sm text-muted-foreground">Carregando relatório...</p>
      ) : isError ? (
        <p role="alert" className="mx-5 mt-5 rounded-2xl bg-expense-bg p-4 text-sm text-expense-fg">Não foi possível carregar os dados do relatório.</p>
      ) : view === "general" ? (
        <section role="tabpanel" aria-label="Relatório geral" className="report-panel-enter mt-3 lg:grid lg:grid-cols-2 lg:items-start dv-stagger">
          <section aria-label="Período do relatório" className="mx-5 rounded-3xl bg-card p-3 shadow-(--shadow-soft) lg:col-span-2">
            <div role="group" aria-label="Escolher mês, trimestre ou ano" className="grid grid-cols-3 gap-1 rounded-2xl bg-cream p-1">
              {PERIODS.map((item) => (
                <button key={item.value} type="button" aria-pressed={period === item.value} onClick={() => { setPeriod(item.value); setPeriodOffset(0); }} className={"min-h-10 rounded-xl px-2 text-xs font-semibold transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40 " + (period === item.value ? "bg-brand text-primary-foreground" : "text-muted-foreground")}>
                  {item.label}
                </button>
              ))}
            </div>
          </section>

          <section aria-label="Resumo do período" className="mx-5 mt-3 rounded-3xl bg-card p-4 shadow-(--shadow-soft)">
            <div className="mb-3 grid grid-cols-[40px_minmax(0,1fr)_40px] items-center">
              <button type="button" aria-label={period === "month" ? "Mês anterior" : period === "quarter" ? "Trimestre anterior" : "Ano anterior"} onClick={() => setPeriodOffset((offset) => offset - 1)} className="flex size-10 items-center justify-center rounded-xl text-brand transition-transform duration-150 active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40">
                <ChevronLeft aria-hidden="true" className="size-5" />
              </button>
              <p aria-live="polite" className="text-center text-sm font-semibold text-foreground">{summary.label}</p>
              <button type="button" aria-label={period === "month" ? "Próximo mês" : period === "quarter" ? "Próximo trimestre" : "Próximo ano"} disabled={periodOffset >= 0} onClick={() => setPeriodOffset((offset) => Math.min(0, offset + 1))} className="flex size-10 items-center justify-center rounded-xl text-brand transition-transform duration-150 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40">
                <ChevronRight aria-hidden="true" className="size-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-3">
              <div>
                <p className="text-xs text-muted-foreground">Receitas</p>
                <p className="font-semibold tabular-nums text-income-fg">{brl(summary.amounts.income)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Despesas</p>
                <p className="font-semibold tabular-nums text-expense-fg">{brl(summary.amounts.expense)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Sobra do período</p>
                <p className={"font-semibold tabular-nums " + (summary.amounts.balance < 0 ? "text-expense-fg" : "text-foreground")}>{brl(summary.amounts.balance)}</p>
              </div>
              <div className="flex items-end justify-start">
                <span className={"rounded-full px-2.5 py-1 text-xs font-semibold " + (summary.savingsPercent >= 0 ? "bg-income-bg text-income-fg" : "bg-expense-bg text-expense-fg")}>
                  {summary.savingsPercent}% guardado
                </span>
              </div>
            </div>
          </section>

          <section aria-label="Detalhamento por categoria" className="mx-5 mt-3 rounded-3xl bg-card p-4 shadow-(--shadow-soft)">
            <div className="flex gap-2">
              {(["expense", "income"] as const).map((kind) => (
                <button key={kind} type="button" aria-pressed={categoryType === kind} onClick={() => setCategoryType(kind)} className={"category-switch-choice min-h-9 rounded-full border px-3 text-xs font-semibold transition-colors duration-200 motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40 " + (categoryType === kind ? "is-selected border-brand bg-brand text-primary-foreground" : "border-track bg-card text-foreground")}>
                  {kind === "expense" ? "Despesas" : "Receitas"}
                </button>
              ))}
            </div>

            <div key={categoryType} className="category-switch-enter mt-3 grid grid-cols-[minmax(0,1fr)_minmax(116px,0.9fr)] items-center gap-2">
              <div className="relative mx-auto aspect-square w-full max-w-[180px]">
                <svg className="category-donut-enter size-full" viewBox="0 0 160 160" role="img" aria-label={"Gráfico de " + (categoryType === "expense" ? "despesas" : "receitas") + " por categoria"}>
                  <g transform="rotate(-90 80 80)">
                    <circle cx="80" cy="80" r="58" fill="none" className="stroke-track" strokeWidth="24" />
                    {summary.categoryTotal > 0 && summary.rows.map((row, index) => {
                      const length = row.cents / summary.categoryTotal * CIRCUMFERENCE;
                      const visibleLength = summary.rows.length > 1 ? Math.max(0, length - 2) : length;
                      const offset = summary.rows.slice(0, index).reduce((sum, previous) => sum + previous.cents / summary.categoryTotal * CIRCUMFERENCE, 0);
                      return <circle key={row.id} cx="80" cy="80" r="58" fill="none" stroke={row.color} strokeWidth="24" strokeDasharray={visibleLength + " " + (CIRCUMFERENCE - visibleLength)} strokeDashoffset={-offset} />;
                    })}
                  </g>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xs text-muted-foreground">{categoryType === "expense" ? "Despesas" : "Receitas"}</span>
                  <span className="text-center font-serif text-[17px] text-foreground">{brl(summary.categoryTotal)}</span>
                </div>
              </div>
              <p className="text-right text-xs text-muted-foreground">{summary.rows.length} {summary.rows.length === 1 ? "categoria" : "categorias"}</p>
            </div>

            {summary.rows.length === 0 ? (
              <p className="py-3 text-center text-sm text-muted-foreground">Sem {categoryType === "expense" ? "despesas" : "receitas"} neste período.</p>
            ) : (
              <ul key={categoryType} className="mt-2 flex flex-col gap-2 category-list-enter">
                {summary.rows.map((row) => (
                  <li key={row.id} className="category-row-enter grid grid-cols-[28px_minmax(0,1fr)_auto_auto] items-center gap-2 text-xs">
                    <span key={categoryType + "-" + row.id} className="category-icon-enter"><CategoryIcon color={row.color} path={row.icon} size={28} /></span>
                    <span className="min-w-0 truncate text-foreground">{row.name}</span>
                    <span className="tabular-nums text-muted-foreground">{row.percent}%</span>
                    <span className="tabular-nums text-foreground">{brl(row.cents)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </section>
      ) : (
        <section role="tabpanel" aria-label="Projeção" className="report-panel-enter mt-3 flex flex-col gap-3 px-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-6">
          <section aria-label="Saldo hoje e projeção" className={"rounded-3xl p-4 shadow-(--shadow-soft) lg:col-span-2 " + (projection.current < 0 ? "bg-[#B9654B] text-white" : "bg-brand text-primary-foreground")}>
            <p className={"text-xs font-semibold " + (projection.current < 0 ? "text-white/95" : "text-brand-soft")}>Saldo hoje</p>
            <p className="mt-1 font-serif text-[30px] font-semibold leading-tight">{brl(projection.current)}</p>
            <p className={"mt-1 text-sm font-medium " + (projection.current < 0 ? "text-white/95" : "text-brand-soft")}>Em {formattedEndMonth}, cerca de {brl(projection.projected)} no ritmo escolhido.</p>
          </section>

          <fieldset className="lg:col-start-1">
            <legend className="mb-2 text-xs font-semibold text-muted-foreground">Ritmo de gastos</legend>
            <div className="flex flex-wrap gap-2">
              {PACE_OPTIONS.map(({ value, label, Icon }) => (
                <button key={value} type="button" aria-pressed={pace === value} onClick={() => setPace(value)} className={"projection-choice flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-[background-color,border-color,transform,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40 " + (pace === value ? "is-selected scale-[1.03] border-brand bg-brand text-primary-foreground shadow-md" : "border-track bg-card text-foreground hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-sm")}>
                  <Icon aria-hidden="true" className="size-3.5" />{label}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="lg:col-start-1">
            <legend className="mb-2 text-xs font-semibold text-muted-foreground">Período da projeção</legend>
            <div className="flex gap-2">
              {HORIZONS.map((months) => (
                <button key={months} type="button" aria-pressed={horizon === months} onClick={() => setHorizon(months)} className={"projection-choice min-h-10 rounded-full border px-3 text-xs font-semibold transition-[background-color,border-color,transform,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.96] motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40 " + (horizon === months ? "is-selected scale-[1.03] border-brand bg-brand text-primary-foreground shadow-md" : "border-track bg-card text-foreground hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-sm")}>
                  {months} meses
                </button>
              ))}
            </div>
          </fieldset>

          <figure className="overflow-hidden rounded-3xl border border-track/70 bg-card p-4 shadow-(--shadow-soft) lg:col-start-1">
            <figcaption className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-foreground">Evolução do saldo</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Estimativa para os próximos {horizon} meses</p>
              </div>
              <span className="shrink-0 rounded-full bg-income-bg px-2.5 py-1 text-[10px] font-semibold text-income-fg">PROJEÇÃO</span>
            </figcaption>
            <div className="mt-4">
              <svg key={pace + "-" + horizon} viewBox={"0 0 " + geometry.width + " " + geometry.height} className="projection-chart-enter block w-full overflow-visible" role="img" aria-label={"Projeção do saldo de hoje até " + formattedEndMonth + ". Saldo inicial " + brl(projection.current) + " e saldo final " + brl(projection.projected)}>
                <defs>
                  <linearGradient id="projection-less-line" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#789783" /><stop offset="100%" stopColor="#263F36" />
                  </linearGradient>
                  <linearGradient id="projection-area-current" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#9A9A91" stopOpacity="0.20" /><stop offset="100%" stopColor="#9A9A91" stopOpacity="0.01" />
                  </linearGradient>
                  <linearGradient id="projection-area-less" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#557B69" stopOpacity="0.24" /><stop offset="100%" stopColor="#557B69" stopOpacity="0.01" />
                  </linearGradient>
                  <linearGradient id="projection-area-more" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#C18A54" stopOpacity="0.20" /><stop offset="100%" stopColor="#C18A54" stopOpacity="0.01" />
                  </linearGradient>
                  <filter id="projection-line-glow" x="-20%" y="-30%" width="140%" height="160%">
                    <feGaussianBlur stdDeviation="3" result="blur" />
                    <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
                  </filter>
                </defs>
                {geometry.grid.map((item, index) => (
                  <g key={index}>
                    <line x1="68" y1={item.y} x2="346" y2={item.y} className="stroke-track" strokeWidth="1" strokeDasharray={index === 3 ? "0" : "3 5"} />
                    <text x="60" y={item.y + 3} textAnchor="end" fontSize="9" className="fill-muted-foreground">{brl(item.value)}</text>
                  </g>
                ))}
                {geometry.paths.map((series) => {
                  const active = series.key === pace;
                  const color = series.key === "current" ? "#9A9A91" : series.key === "less" ? "#557B69" : "#C18A54";
                  const first = series.coords[0]!;
                  const last = series.coords[series.coords.length - 1]!;
                  const area = series.line + " L " + last.x.toFixed(1) + " 150 L " + first.x.toFixed(1) + " 150 Z";
                  return (
                    <g key={series.key}>
                      {active && <path d={area} fill={"url(#projection-area-" + series.key + ")"} />}
                      <path d={series.line} fill="none" stroke={series.key === "less" ? "url(#projection-less-line)" : color} strokeWidth={active ? 3.6 : 1.9} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={series.key === "current" ? undefined : "5 5"} opacity={active ? 1 : 0.48} filter={active ? "url(#projection-line-glow)" : undefined} className="projection-line-draw" style={{ animationDelay: (series.key === "current" ? 0 : series.key === "less" ? 420 : 840) + "ms" }} />
                      <circle cx={first.x} cy={first.y} r={active ? 3.5 : 2.5} fill={color} opacity={active ? 1 : 0.55} />
                      <circle cx={last.x} cy={last.y} r={active ? 5.5 : 3.5} fill={color} stroke="var(--card)" strokeWidth="2.5" />
                    </g>
                  );
                })}
              </svg>
              <div className="mt-1 flex justify-between text-[11px] font-medium text-muted-foreground">
                <span>Hoje</span>
                <span>{fromISO(addMonths(today, Math.round(horizon / 2))).toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}</span>
                <span>{formattedEndMonth}</span>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-[10px] text-muted-foreground" aria-label="Legenda dos cenários">
              <span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full" style={{ backgroundColor: "#9A9A91" }} /> Ritmo atual</span>
              <span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full" style={{ backgroundColor: "#557B69" }} /> 10% menos</span>
              <span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full" style={{ backgroundColor: "#C18A54" }} /> 10% mais</span>
            </div>
            <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-cream/70 px-3.5 py-3">
              <div>
                <p className="text-[11px] text-muted-foreground">Saldo previsto</p>
                <p className="mt-0.5 text-[10px] text-muted-foreground">Ao final do período</p>
              </div>
              <span className={"font-serif text-xl font-semibold tabular-nums " + (projection.projected < 0 ? "text-expense-fg" : "text-brand")}>{brl(projection.projected)}</span>
            </div>
          </figure>

          <p className="px-1 text-[11px] leading-relaxed text-muted-foreground lg:col-start-1">{spendingHistory.hasExpenseBasis ? "Simulação baseada na média mensal de despesas dos últimos três meses" + (spendingHistory.observedMonths > 0 ? " (incluindo meses sem gastos)." : ", usando uma estimativa do mês atual.") + " Os botões ajustam esse valor em 10%." : "Ainda não há despesas registradas para calcular a diferença entre os cenários. Você já pode selecionar as opções; as linhas vão se diferenciar assim que houver gastos lançados."}</p>

          <section aria-label="Lançamentos previstos" className="rounded-3xl bg-card p-4 shadow-(--shadow-soft) lg:col-start-2 lg:row-span-5 lg:row-start-2">
            <h2 className="mb-3 font-serif text-lg text-brand">Lançamentos previstos</h2>
            {projection.items.length === 0 ? (
              <div>
                <p className="text-sm text-muted-foreground">Nenhum lançamento programado para o período.</p>
                <button type="button" onClick={() => setDialogOpen(true)} className="mt-3 min-h-10 rounded-xl bg-brand px-4 text-sm font-semibold text-primary-foreground transition-transform duration-150 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40">Programar lançamento</button>
              </div>
            ) : (
              <ul className="flex flex-col gap-2">
                {projection.items.slice(0, 4).map(({ tx, date }, stepIndex) => {
                  const category = categories.find((item) => item.id === tx.category_id);
                  const description = ("description" in tx && (tx as Transaction).description) || category?.name || "Lançamento";
                  return (
                    <li key={tx.id + date} className="projection-step grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b border-track pb-2 last:border-0 last:pb-0" style={{ animationDelay: stepIndex * 110 + "ms" }}>
                      <span className="flex w-10 flex-col items-center leading-none">
                        <span className="font-serif text-lg text-brand">{fromISO(date).getDate()}</span>
                        <span className="text-[10px] uppercase text-muted-foreground">{fromISO(date).toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}</span>
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-foreground">{description}</span>
                        <span className="block truncate text-[11px] text-muted-foreground">{category?.name ?? "Outros"}{tx.is_recurring ? " · recorrente" : ""}</span>
                      </span>
                      <span className={"rounded-[10px] px-2 py-1 text-xs font-bold " + (tx.type === "expense" ? "bg-expense-bg text-expense-fg" : "bg-income-bg text-income-fg")}>
                        {tx.type === "expense" ? "−" : "+"}{brl(tx.amount_cents)}
                      </span>
                    </li>
                  );
                })}
                {projection.items.length > 4 && <li className="text-center text-xs text-muted-foreground">+ {projection.items.length - 4} lançamentos no cálculo</li>}
              </ul>
            )}
          </section>
        </section>
      )}

      </div>

      <Dialog open={exportOpen} onOpenChange={(open) => { setExportOpen(open); if (!open && exportOnly && !printingExport.current) onCloseExport?.(); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-3xl border-track bg-cream p-5 sm:p-6">
          <DialogHeader className="pr-7 text-left">
            <div className="mb-2 flex size-11 items-center justify-center rounded-2xl bg-brand text-primary-foreground"><FileText aria-hidden="true" className="size-5" /></div>
            <DialogTitle className="font-serif text-2xl text-brand">Exportar relatório</DialogTitle>
            <DialogDescription>Gere um documento PDF completo, com indicadores, gráficos, categorias e todos os lançamentos de {reportMonthLabel}.</DialogDescription>
          </DialogHeader>
          <div className="mt-2 grid gap-3">
            <button type="button" aria-pressed={exportScope === "personal"} onClick={() => setExportScope("personal")} className={"rounded-2xl border p-4 text-left transition-colors " + (exportScope === "personal" ? "border-brand bg-brand/10 ring-2 ring-brand/15" : "border-track bg-card hover:border-brand/40")}>
              <span className="flex items-center justify-between gap-3">
                <span className="font-semibold text-foreground">Relatório particular</span>
                <span className={"size-4 rounded-full border-4 " + (exportScope === "personal" ? "border-brand bg-white" : "border-muted-foreground/40")} />
              </span>
              <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">Somente receitas e despesas lançadas pela sua conta. Ideal para uma visão financeira individual e privada.</span>
            </button>
            <button type="button" aria-pressed={exportScope === "couple"} onClick={() => setExportScope("couple")} disabled={!couple?.partner} className={"rounded-2xl border p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 " + (exportScope === "couple" ? "border-brand bg-brand/10 ring-2 ring-brand/15" : "border-track bg-card hover:border-brand/40")}>
              <span className="flex items-center justify-between gap-3">
                <span className="font-semibold text-foreground">Relatório do casal</span>
                <span className={"size-4 rounded-full border-4 " + (exportScope === "couple" ? "border-brand bg-white" : "border-muted-foreground/40")} />
              </span>
              <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{couple?.partner ? "Consolida os lançamentos compartilhados do casal em uma visão financeira conjunta." : "Conecte seu parceiro ao DUVORA para liberar o relatório financeiro do casal."}</span>
            </button>
          </div>
          <div className="rounded-xl bg-card px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
            O PDF inclui identificação de quem exportou, período, resumo financeiro, gráficos de movimentação, análise por categoria, situação de pagamentos e relação detalhada dos lançamentos.
          </div>
          <button type="button" onClick={exportPdf} disabled={!couple || isLoading || isError || (exportScope === "couple" && !couple.partner)} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand px-4 text-sm font-semibold text-primary-foreground shadow-sm transition-transform active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50">
            <Download aria-hidden="true" className="size-4" /> Gerar PDF profissional
          </button>
        </DialogContent>
      </Dialog>

      <section id="duvora-export-report" aria-label="Relatório financeiro exportado" className="hidden">
        <style>{`
          @page { size: A4; margin: 0; }
          @media print {
            body * { visibility: hidden !important; }
            #duvora-export-report, #duvora-export-report * { visibility: visible !important; }
            #duvora-export-report { display: block !important; position: absolute !important; inset: 0 auto auto 0 !important; width: 100% !important; color: #263b32 !important; background: #fff !important; font-family: Inter, Arial, sans-serif !important; font-size: 9px !important; }
            #duvora-export-report .report-page { box-sizing: border-box; width: 210mm; min-height: 297mm; padding: 11mm 12mm 12mm; position: relative; break-after: page; page-break-after: always; background: #fff; }
            #duvora-export-report .report-page:last-child { break-after: auto; page-break-after: auto; }
            #duvora-export-report .report-grid { background-image: linear-gradient(to right, #edf1ed 1px, transparent 1px), linear-gradient(to bottom, #edf1ed 1px, transparent 1px); background-size: 18px 18px; }
            #duvora-export-report table { width: 100%; border-collapse: collapse; }
            #duvora-export-report th { background: #385747; color: #fff; font-weight: 600; }
            #duvora-export-report th, #duvora-export-report td { padding: 5px 6px; border-bottom: 1px solid #e7ebe6; text-align: left; }
            #duvora-export-report tbody tr:nth-child(even) { background: #f4f6f2; }
            #duvora-export-report .report-card { break-inside: avoid; }
            #duvora-export-report .report-footer { position: absolute; left: 12mm; right: 12mm; bottom: 6mm; border-top: 1px solid #e3e9e3; padding-top: 6px; display: flex; justify-content: space-between; color: #78847c; font-size: 7px; }
            #duvora-export-report .report-page-break { break-before: page; }
          }
        `}</style>
        <div style={{ color: "#263b32", background: "#fff", fontFamily: "Inter, Arial, sans-serif" }}>
          <article className="report-page">
            <header style={{ background: "#385747", color: "#fff", margin: "-11mm -12mm 10px", padding: "9mm 12mm 7mm", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontSize: "7px", letterSpacing: "2px", opacity: .82, marginBottom: "5px" }}>DUVORA · INTELIGÊNCIA FINANCEIRA</div>
                <h1 style={{ fontSize: "20px", lineHeight: 1.12, fontWeight: 700, margin: 0 }}>{`Relatório financeiro — ${reportMonthLabel}`}</h1>
                <div style={{ fontSize: "9px", marginTop: "5px", opacity: .9, textTransform: "capitalize" }}>{reportMonthLabel}</div>
              </div>
              <div style={{ textAlign: "right", minWidth: "95px" }}>
                <div style={{ display: "inline-block", background: "#fff", borderRadius: "12px", padding: "7px 10px" }}><Logo size={50} className="text-[#385747]" /></div>
                <div style={{ fontSize: "8px", marginTop: "6px", letterSpacing: "1.5px" }}>{exportScope === "personal" ? "PARTICULAR" : "RELATÓRIO DO CASAL"}</div>
              </div>
            </header>
            <div style={{ display: "flex", justifyContent: "space-between", gap: "16px", marginBottom: "10px", color: "#68766d", fontSize: "7px" }}>
              <div><strong style={{ color: "#263b32" }}>Exportado por</strong> · {couple?.me.name || "Usuário DUVORA"}<br /><strong style={{ color: "#263b32" }}>Escopo</strong> · {exportScope === "personal" ? "Financeiro individual e privado" : "Visão financeira consolidada do casal"}{exportScope === "couple" && couple?.partner ? <><br /><strong style={{ color: "#263b32" }}>Parceiro(a)</strong> · {couple.partner.name}</> : null}</div>
              <div style={{ textAlign: "right" }}><strong style={{ color: "#263b32" }}>Gerado em</strong> · {new Date().toLocaleString("pt-BR")}<br /><strong style={{ color: "#263b32" }}>Período</strong> · {reportMonthStart.split("-").reverse().join("/")} – {reportMonthEnd.split("-").reverse().join("/")}</div>
            </div>
            <div className="report-grid" style={{ padding: "9px", borderRadius: "10px", marginBottom: "9px" }}>
              <div style={{ display: "flex", alignItems: "end", justifyContent: "space-between", marginBottom: "9px" }}>
                <div><div style={{ color: "#385747", fontWeight: 700, fontSize: "12px" }}>Visão geral</div><div style={{ color: "#78847c", fontSize: "7px", marginTop: "2px" }}>Panorama das movimentações registradas no período</div></div>
                <span style={{ color: "#78847c", fontSize: "8px" }}>01 / 02</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "6px" }}>
                {[
                  ["Receitas", brl(reportTotals.income), "#287653"],
                  ["Despesas", brl(reportTotals.expense), "#B9654B"],
                  ["Saldo do mês", brl(reportTotals.balance), reportTotals.balance < 0 ? "#B9654B" : "#385747"],
                  ["Pendentes", String(reportPending.length), "#B9654B"],
                ].map(([label, value, color]) => <div className="report-card" key={label} style={{ background: "#fff", border: "1px solid #e3e9e3", borderRadius: "8px", padding: "7px" }}><div style={{ color: "#78847c", fontSize: "7px", marginBottom: "3px" }}>{label}</div><strong style={{ color, fontSize: "11px" }}>{value}</strong></div>)}
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1.1fr .9fr", gap: "9px", marginBottom: "9px" }}>
              <section className="report-card" style={{ border: "1px solid #e3e9e3", borderRadius: "9px", padding: "8px" }}>
                <h2 style={{ color: "#385747", fontSize: "11px", margin: "0 0 3px" }}>Despesas por categoria</h2>
                <p style={{ color: "#78847c", fontSize: "7px", margin: "0 0 6px" }}>Distribuição dos principais grupos de gastos.</p>
                <svg viewBox="0 0 390 175" role="img" aria-label="Gráfico de despesas por categoria" style={{ width: "100%", height: "auto" }}>
                  {[0,1,2,3].map(n => <line key={n} x1="8" x2="382" y1={20+n*40} y2={20+n*40} stroke="#edf0ec" />)}
                  {reportCategories.filter(row => row.kind === "expense").sort((a,b)=>b.cents-a.cents).slice(0,5).map((row,index) => {
                    const x=16+index*75; const h=row.cents/reportCategoryMax*105;
                    return <g key={row.id}><rect x={x} y={132-h} width="42" height={h} rx="5" fill={index===0?"#B9654B":"#557B69"} /><text x={x+21} y={Math.max(12,124-h)} textAnchor="middle" fontSize="9" fontWeight="700" fill="#385747">{Math.round(row.cents/100)}</text><text x={x+21} y="148" textAnchor="middle" fontSize="8" fill="#68766d">{row.name.slice(0,10)}</text></g>;
                  })}
                </svg>
                <div style={{ color: "#78847c", fontSize: "7px" }}>Maior categoria destacada em terracota · valores em R$</div>
              </section>
              <section className="report-card" style={{ border: "1px solid #e3e9e3", borderRadius: "9px", padding: "8px" }}>
                <h2 style={{ color: "#385747", fontSize: "11px", margin: "0 0 3px" }}>Indicadores do mês</h2>
                <p style={{ color: "#78847c", fontSize: "7px", margin: "0 0 6px" }}>Leitura objetiva da saúde financeira.</p>
                <div style={{ padding: "6px 0", borderBottom: "1px solid #edf0ec" }}><div style={{ color: "#78847c", fontSize: "8px" }}>Taxa de economia</div><strong style={{ fontSize: "16px", color: reportSavingsRate !== null && reportSavingsRate >= 0 ? "#287653" : "#B9654B" }}>{reportSavingsRate === null ? "—" : reportSavingsRate + "%"}</strong></div>
                <div style={{ padding: "6px 0", borderBottom: "1px solid #edf0ec" }}><div style={{ color: "#78847c", fontSize: "8px" }}>Renda comprometida</div><strong style={{ fontSize: "16px", color: "#385747" }}>{reportTotals.income > 0 ? Math.round(reportTotals.expense/reportTotals.income*100)+"%" : "—"}</strong></div>
                <div style={{ padding: "6px 0" }}><div style={{ color: "#78847c", fontSize: "8px" }}>Total de lançamentos</div><strong style={{ fontSize: "16px", color: "#385747" }}>{reportTransactions.length}</strong></div>
              </section>
            </div>
            <section className="report-card" style={{ border: "1px solid #e3e9e3", borderRadius: "9px", padding: "8px", marginBottom: "12px" }}>
              <h2 style={{ color: "#385747", fontSize: "11px", margin: "0 0 3px" }}>Detalhamento das despesas por categoria</h2>
              <p style={{ color: "#78847c", fontSize: "8px", margin: "0 0 9px" }}>Categorias com maior participação nas despesas.</p>
              {reportCategories.filter(row=>row.kind==="expense").sort((a,b)=>b.cents-a.cents).slice(0,6).map(row=><div key={row.id} style={{ display:"grid", gridTemplateColumns:"minmax(0,1fr) 2fr auto", gap:"6px", alignItems:"center", marginBottom:"5px" }}><span style={{ display:"flex", alignItems:"center", gap:"6px" }}><i style={{ width:"7px", height:"7px", borderRadius:"50%", background:row.name===topExpense?.name?"#B9654B":"#557B69" }} />{row.name}</span><div style={{ height:"7px", background:"#edf0ec", borderRadius:"8px", overflow:"hidden" }}><div style={{ width:(row.cents/reportCategoryMax*100)+"%", height:"7px", background:row.name===topExpense?.name?"#B9654B":"#557B69", borderRadius:"8px" }} /></div><strong>{brl(row.cents)}</strong></div>)}
              {!reportCategories.some(row=>row.kind==="expense") && <div style={{ color:"#78847c" }}>Ainda não há despesas registradas neste mês.</div>}
            </section>
            <footer className="report-footer"><span>DUVORA · Documento confidencial · Dados registrados no aplicativo</span><span>1 · Visão geral</span></footer>
          </article>

          <article className="report-page">
            <header style={{ display:"flex", justifyContent:"space-between", alignItems:"center", borderBottom:"2px solid #385747", paddingBottom:"6px", marginBottom:"8px" }}>
              <div><div style={{ color:"#385747", fontSize:"8px", letterSpacing:"2px", fontWeight:700 }}>DUVORA · INTELIGÊNCIA FINANCEIRA</div><h2 style={{ color:"#263b32", fontSize:"17px", margin:"3px 0 0" }}>Análise financeira</h2><div style={{ color:"#78847c", fontSize:"8px", textTransform:"capitalize" }}>{reportMonthLabel} · {exportScope==="personal"?"Relatório particular":"Relatório do casal"}</div></div>
              <Logo size={40} className="text-[#385747]" />
            </header>
            <section className="report-card" style={{ border:"1px solid #e3e9e3", borderRadius:"10px", padding:"8px", marginBottom:"8px" }}>
              <h3 style={{ color:"#385747", fontSize:"11px", margin:"0 0 6px" }}>Evolução diária · Receitas x despesas</h3>
              <div style={{ display:"flex", gap:"8px", marginBottom:"5px", fontSize:"8px" }}><span style={{ color:"#287653" }}>■ Receitas</span><span style={{ color:"#B9654B" }}>■ Despesas</span></div>
              <svg viewBox="0 0 700 160" role="img" aria-label="Gráfico diário de receitas e despesas" style={{ width:"100%", height:"auto" }}>
                {[0,1,2,3].map(n=><line key={n} x1="20" x2="690" y1={12+n*35} y2={12+n*35} stroke="#e8ece8" />)}
                {dailyReport.map(day=>{const x=26+(day.day-1)*(650/Math.max(1,dailyReport.length));const hi=day.income/dailyMax*105;const he=day.expense/dailyMax*105;return <g key={day.day}><rect x={x} y={120-hi} width="5" height={hi} rx="1.5" fill="#43866a"/><rect x={x+6} y={120-he} width="5" height={he} rx="1.5" fill="#B9654B"/>{(day.day===1||day.day%5===0||day.day===dailyReport.length)&&<text x={x+5} y="139" textAnchor="middle" fontSize="9" fill="#718077">{day.day}</text>}</g>;})}
              </svg>
            </section>
            <section className="report-card" style={{ border:"1px solid #e3e9e3", borderRadius:"10px", padding:"8px", marginBottom:"8px" }}>
              <h3 style={{ color:"#385747", fontSize:"11px", margin:"0 0 6px" }}>Comparativo por categoria · mês anterior</h3>
              <table><thead><tr><th>Categoria</th><th>Tipo</th><th>Mês anterior</th><th>Mês atual</th><th>Variação</th></tr></thead><tbody>
                {comparisonRows.length ? comparisonRows.map(row=><tr key={row.id}><td>{row.name}</td><td>{row.kind==="income"?"Receita":"Despesa"}</td><td>{brl(row.previous)}</td><td>{brl(row.current)}</td><td style={{ color:row.variance>0?(row.kind==="expense"?"#B9654B":"#287653"):row.variance<0?(row.kind==="expense"?"#287653":"#B9654B"):"#68766d", fontWeight:700 }}>{row.variance>0?"+":row.variance<0?"−":""}{brl(Math.abs(row.variance))}</td></tr>) : <tr><td colSpan={5}>Sem dados para comparação.</td></tr>}
              </tbody></table>
              <p style={{ color:"#78847c", fontSize:"7px", marginTop:"6px" }}>Comparativo calculado com lançamentos registrados nos dois períodos. Não representa orçamento planejado.</p>
            </section>
            <section className="report-card" style={{ border:"1px solid #e3e9e3", borderRadius:"10px", padding:"8px", marginBottom:"8px" }}>
              <h3 style={{ color:"#385747", fontSize:"11px", margin:"0 0 6px" }}>Insights financeiros</h3>
              {reportInsights.length ? <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:"6px" }}>{reportInsights.map((insight,index)=><div key={insight.title} style={{ borderRadius:"7px", padding:"7px", background:insight.tone==="warning"?"#fbf0e9":insight.tone==="positive"?"#edf5ef":"#f2f4f0", borderLeft:"3px solid "+(insight.tone==="warning"?"#B9654B":insight.tone==="positive"?"#43866a":"#8b9a8e") }}><div style={{ fontWeight:700, marginBottom:"5px", color:"#385747", fontSize:"8px" }}>{String(index+1).padStart(2,"0")} · {insight.title}</div><div style={{ color:"#58675f", fontSize:"7px", lineHeight:1.35 }}>{insight.text}</div></div>)}</div> : <p style={{ color:"#78847c" }}>Ainda não há dados suficientes para gerar insights confiáveis.</p>}
            </section>
            <section className="report-card" style={{ border:"1px solid #e3e9e3", borderRadius:"10px", padding:"8px", marginBottom:"8px" }}>
              <h3 style={{ color:"#385747", fontSize:"11px", margin:"0 0 6px" }}>Situação dos pagamentos</h3>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"8px" }}>
                <div style={{ background:"#edf5ef", borderRadius:"7px", padding:"7px" }}><div style={{ color:"#68766d", fontSize:"8px" }}>Pagos / recebidos</div><strong style={{ color:"#287653", fontSize:"13px" }}>{reportPaid.length}</strong><div style={{ fontSize:"9px" }}>{brl(reportPaid.reduce((sum,tx)=>sum+tx.amount_cents,0))}</div></div>
                <div style={{ background:"#fbf0e9", borderRadius:"7px", padding:"7px" }}><div style={{ color:"#68766d", fontSize:"8px" }}>Pendentes / a receber</div><strong style={{ color:"#B9654B", fontSize:"13px" }}>{reportPending.length}</strong><div style={{ fontSize:"9px" }}>{brl(reportPending.reduce((sum,tx)=>sum+tx.amount_cents,0))}</div></div>
              </div>
            </section>
            <div style={{ color:"#78847c", fontSize:"6.5px", lineHeight:1.4, marginTop:"7px" }}>Este documento apresenta uma leitura descritiva dos lançamentos disponíveis no DUVORA. Indicadores de orçamento só são exibidos quando houver dados de planejamento cadastrados. Variações comparam o mês atual ao anterior.</div>
            <footer className="report-footer"><span>DUVORA · Relatório confidencial · Exportado por {couple?.me.name || "Usuário DUVORA"}</span><span>2 · Análise financeira</span></footer>
          </article>

          {reportTransactions.length > 0 && <article className="report-page">
            <header style={{ display:"flex", justifyContent:"space-between", alignItems:"center", borderBottom:"2px solid #385747", paddingBottom:"9px", marginBottom:"12px" }}><div><div style={{ color:"#385747", fontSize:"8px", letterSpacing:"2px", fontWeight:700 }}>DUVORA · ANEXO</div><h2 style={{ color:"#263b32", fontSize:"18px", margin:"4px 0 0" }}>Movimentações detalhadas</h2><div style={{ color:"#78847c", fontSize:"8px" }}>{reportTransactions.length} registros · {reportMonthLabel}</div></div><Logo size={38} className="text-[#385747]" /></header>
            <table><thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Tipo</th><th>Status</th><th>Responsável</th><th>Valor</th></tr></thead><tbody>
              {reportTransactions.map(tx=><tr key={tx.id}><td>{fromISO(tx.transaction_date).toLocaleDateString("pt-BR")}</td><td>{tx.description||"Lançamento"}</td><td>{categories.find(category=>category.id===tx.category_id)?.name??"Outros"}</td><td>{tx.type==="income"?"Receita":"Despesa"}</td><td>{tx.paid?(tx.type==="income"?"Recebido":"Pago"):(tx.type==="income"?"A receber":"Pendente")}</td><td>{tx.user_id===couple?.userId?(couple?.me.name||"Você"):(couple?.partner?.name||"Parceiro(a)")}</td><td>{brl(tx.amount_cents)}</td></tr>)}
            </tbody></table>
            <footer className="report-footer"><span>DUVORA · Documento confidencial</span><span>Anexo · Movimentações</span></footer>
          </article>}
        </div>
      </section>

      <TransactionDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </main>
  );
}


export function MovementReportExport({ onClose }: { onClose: () => void }) {
  return <Reports exportOnly onCloseExport={onClose} />;
}
