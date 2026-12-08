import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useRef, useState, type TouchEvent } from "react";
import { createPortal } from "react-dom";
import { CategoryIcon } from "@/components/app/CategoryIcon";
import { NotificationsBell } from "@/components/app/NotificationsBell";
import { TransactionDialog } from "@/components/app/TransactionDialog";
import { firstName, useCategories, useCouple, useTransactions } from "@/lib/data";
import { brl, byCategory, forecast, fromISO, inRange, statusLabel, todayISO, toISO, totals } from "@/lib/finance";

export const Route = createFileRoute("/_authenticated/inicio")({
  head: () => ({
    meta: [
      { title: "Duvora — Início" },
      { name: "description", content: "Acompanhe as despesas do mês e veja as próximas previsões." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:title", content: "Duvora — Início" },
      { property: "og:description", content: "Acompanhe as despesas do mês e veja as próximas previsões." },
    ],
  }),
  component: Index,
});

type Tipo = "d" | "r";

const CIRCUMFERENCE = 2 * Math.PI * 60;
const MAX_FORECAST_MONTHS = 12;

function monthRange(offset: number, today: string) {
  const current = fromISO(today);
  const first = new Date(current.getFullYear(), current.getMonth() + offset, 1);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
  const label = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(first);
  return {
    from: toISO(first),
    to: toISO(last),
    label: label.charAt(0).toLocaleUpperCase("pt-BR") + label.slice(1),
  };
}

function Index() {
  const [tipo, setTipo] = useState<Tipo>("d");
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const { data: couple } = useCouple();
  const { data: cats = [] } = useCategories();
  const { data: txs = [], isLoading, isError } = useTransactions(couple?.coupleId);
  const today = todayISO();
  const range = monthRange(monthOffset, today);
  const isForecast = monthOffset > 0;

  const { t, rows, total } = useMemo(() => {
    let list = [];
    if (monthOffset > 0) {
      const daysToEnd = Math.max(
        0,
        Math.round((fromISO(range.to).getTime() - fromISO(today).getTime()) / 86_400_000),
      );
      list = forecast(txs, today, daysToEnd).items
        .filter((item) => item.date >= range.from && item.date <= range.to)
        .map((item) => item.tx);
    } else {
      const end = monthOffset === 0 ? today : range.to;
      list = inRange(txs, range.from, end);
    }

    const t = totals(list);
    const transactionType = tipo === "d" ? "expense" : "income";
    const rows = byCategory(list, transactionType).map((row) => {
      const category = cats.find((item) => item.id === row.category_id);
      return {
        ...row,
        name: category?.name ?? "Outros",
        color: category?.color ?? "#7A7468",
      };
    });
    return { t, rows, total: transactionType === "expense" ? t.expense : t.income };
  }, [txs, cats, monthOffset, range.from, range.to, today, tipo]);

  const monthMovements = useMemo(() => {
    if (monthOffset > 0) {
      const daysToEnd = Math.max(
        0,
        Math.round((fromISO(range.to).getTime() - fromISO(today).getTime()) / 86_400_000),
      );
      return forecast(txs, today, daysToEnd).items
        .filter((item) => item.date >= range.from && item.date <= range.to)
        .map((item) => item.tx)
        .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date));
    }
    return txs
      .filter((item) => item.transaction_date >= range.from && item.transaction_date <= range.to)
      .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date));
  }, [txs, monthOffset, range.from, range.to, today]);

  const monthBalance = monthMovements.reduce(
    (sum, item) => sum + (item.type === "income" ? item.amount_cents : -item.amount_cents),
    0,
  );
  const recentMovements = monthMovements.slice(0, 5);

  const segments = useMemo(() => {
    let offset = 0;
    return rows.map((row) => {
      const length = total > 0 ? (row.cents / total) * CIRCUMFERENCE : 0;
      const visibleLength = rows.length > 1 ? Math.max(0, length - 2) : length;
      const segment = {
        id: row.category_id,
        color: row.color,
        dash: visibleLength + " " + (CIRCUMFERENCE - visibleLength),
        offset: -offset,
      };
      offset += length;
      return segment;
    });
  }, [rows, total]);

  const selectedCategory = rows.find((row) => row.category_id === selectedCategoryId) ?? null;

  function goToMonth(nextOffset: number) {
    setMonthOffset(nextOffset);
    setSelectedCategoryId(null);
  }

  function handleTouchStart(event: TouchEvent<HTMLElement>) {
    touchStartX.current = event.changedTouches[0]?.clientX ?? null;
  }

  function handleTouchEnd(event: TouchEvent<HTMLElement>) {
    const startX = touchStartX.current;
    const endX = event.changedTouches[0]?.clientX;
    touchStartX.current = null;
    if (startX == null || endX == null) return;

    const delta = endX - startX;
    if (Math.abs(delta) < 56) return;
    if (delta < 0 && monthOffset < MAX_FORECAST_MONTHS) goToMonth(monthOffset + 1);
    if (delta > 0) goToMonth(monthOffset - 1);
  }

  const centerLabel = selectedCategory?.name ?? (isForecast ? "Previsão" : tipo === "d" ? "Despesas" : "Receitas");
  const centerValue = selectedCategory?.cents ?? total;
  const centerPercent = selectedCategory && total > 0 ? Math.round((selectedCategory.cents / total) * 100) : null;
  const balanceLabel = isForecast ? "SALDO PREVISTO" : "SALDO DO MÊS";
  const balanceValue = isLoading || isError ? "—" : brl(t.balance);
  const emptyMessage = isForecast
    ? "Sem lançamentos programados para este mês."
    : "Nenhuma " + (tipo === "d" ? "despesa" : "receita") + " neste mês. Toque no + para registrar.";

  return (
    <main className="bg-cream">
      <div className="mx-auto flex w-full max-w-[480px] flex-col">
        <header className="relative flex flex-col items-center gap-1.5 rounded-b-[32px] bg-brand px-6 pt-6 pb-16">
          <div className="absolute top-3 right-3">
            <NotificationsBell />
          </div>
          <span className="text-[13px] font-semibold tracking-[3px] text-brand-soft">{balanceLabel}</span>
          <span className="font-serif text-[40px] tabular-nums text-primary-foreground">{balanceValue}</span>
          <div className="mt-2 flex w-full" role="tablist" aria-label="Tipo de lançamento">
            {([[ "d", "DESPESAS" ], [ "r", "RECEITAS" ]] as [Tipo, string][]).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tipo === key}
                onClick={() => {
                  setTipo(key);
                  setSelectedCategoryId(null);
                }}
                className={"min-h-[46px] flex-1 border-b-[3px] text-base font-bold tracking-[1px] transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-mint " +
                  (tipo === key ? "border-brand-mint text-primary-foreground" : "border-transparent text-brand-soft")}
              >
                {label}
              </button>
            ))}
          </div>
        </header>

        <section
          className="relative mx-5 -mt-10 flex flex-col gap-3 rounded-3xl bg-card px-4 pt-4 pb-4 shadow-(--shadow-float) touch-pan-y"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={() => { touchStartX.current = null; }}
          aria-label="Resumo mensal por categoria"
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              aria-label="Ver mês anterior"
              onClick={() => goToMonth(monthOffset - 1)}
              className="flex size-11 shrink-0 items-center justify-center rounded-full text-brand transition-colors duration-150 hover:bg-brand/10 active:bg-brand/15 motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50"
            >
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
            <div className="min-w-0 flex-1 text-center">
              <p className="truncate text-[15px] font-semibold text-foreground" aria-live="polite" aria-atomic="true">{range.label}</p>
              <span className={"mt-1 inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold " +
                (isForecast ? "bg-income-bg text-income-fg" : monthOffset === 0 ? "bg-brand/10 text-brand" : "bg-secondary text-muted-foreground")}>
                {isForecast ? "Previsão" : monthOffset === 0 ? "Mês atual" : "Histórico"}
              </span>
            </div>
            <button
              type="button"
              aria-label="Ver próximo mês"
              disabled={monthOffset >= MAX_FORECAST_MONTHS}
              onClick={() => goToMonth(Math.min(MAX_FORECAST_MONTHS, monthOffset + 1))}
              className="flex size-11 shrink-0 items-center justify-center rounded-full text-brand transition-colors duration-150 hover:bg-brand/10 active:bg-brand/15 disabled:pointer-events-none disabled:opacity-30 motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50 disabled:focus-visible:ring-0"
            >
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          </div>

          {monthOffset !== 0 && (
            <button
              type="button"
              onClick={() => goToMonth(0)}
              className="min-h-9 self-center rounded-full px-3 text-xs font-semibold text-brand transition-colors duration-150 hover:bg-brand/10 motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50"
            >
              Voltar ao mês atual
            </button>
          )}

          {isForecast && (
            <p className="rounded-xl bg-income-bg px-3 py-2 text-center text-xs leading-relaxed text-income-fg">
              Previsão baseada apenas em lançamentos programados e recorrentes.
            </p>
          )}

          <div className="flex flex-col items-center pt-1">
            <div className="relative mx-auto aspect-square w-full max-w-[196px]">
              <svg
                className="size-full"
                viewBox="0 0 160 160"
                role="img"
                aria-label={"Gráfico de " + (tipo === "d" ? "despesas" : "receitas") + " por categoria em " + range.label}
              >
                <g transform="rotate(-90 80 80)">
                  <circle cx="80" cy="80" r="60" fill="none" className="stroke-track" strokeWidth="26" />
                  {total > 0 && segments.map((segment) => (
                    <circle
                      key={segment.id}
                      cx="80"
                      cy="80"
                      r="60"
                      fill="none"
                      stroke={segment.color}
                      strokeWidth="26"
                      strokeDasharray={segment.dash}
                      strokeDashoffset={segment.offset}
                      opacity={selectedCategoryId && selectedCategoryId !== segment.id ? 0.28 : 1}
                      className="transition-[stroke-dasharray,stroke-dashoffset,opacity] duration-300 motion-reduce:transition-none"
                    />
                  ))}
                </g>
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-8 text-center" aria-live="polite" aria-atomic="true">
                <span className="max-w-full truncate text-[11px] font-medium text-muted-foreground">{centerLabel}</span>
                <span className="mt-0.5 font-serif text-[21px] tabular-nums leading-tight text-foreground">{isForecast && rows.length === 0 && !isLoading && !isError ? "—" : brl(centerValue)}</span>
                {centerPercent != null && <span className="mt-0.5 text-[11px] tabular-nums text-muted-foreground">{centerPercent}% do total</span>}
              </div>
            </div>
          </div>

          {isLoading ? (
            <p className="py-3 text-center text-sm text-muted-foreground" role="status">Carregando dados do mês…</p>
          ) : isError ? (
            <p className="rounded-xl bg-expense-bg px-3 py-3 text-center text-sm text-expense-fg" role="alert">
              Não foi possível carregar os dados. Tente novamente em instantes.
            </p>
          ) : rows.length === 0 ? (
            <p className="rounded-xl bg-secondary/60 px-3 py-3 text-center text-sm text-muted-foreground">{emptyMessage}</p>
          ) : (
            <ul className="flex flex-col gap-1" aria-label="Categorias e valores">
              {rows.map((row) => {
                const percent = total > 0 ? Math.round((row.cents / total) * 100) : 0;
                const selected = selectedCategoryId === row.category_id;
                return (
                  <li key={row.category_id}>
                    <button
                      type="button"
                      aria-label={row.name + ", " + brl(row.cents) + ", " + percent + "% do total"}
                      aria-pressed={selected}
                      onClick={() => setSelectedCategoryId(selected ? null : row.category_id)}
                      className={"grid min-h-12 w-full grid-cols-[10px_minmax(0,1fr)_auto_auto] items-center gap-2 rounded-xl px-2 text-left transition-colors duration-150 hover:bg-secondary/70 active:bg-secondary motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50 " +
                        (selected ? "bg-secondary" : "")}
                    >
                      <span aria-hidden="true" className="size-2.5 rounded-[3px]" style={{ backgroundColor: row.color }} />
                      <span className="min-w-0 truncate text-sm font-medium text-foreground">{row.name}</span>
                      <span className="text-xs tabular-nums text-muted-foreground">{percent}%</span>
                      <span className="text-right text-sm font-semibold tabular-nums text-foreground">{brl(row.cents)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="recent-movements-title" className="mx-5 mt-4">
          <div className="flex items-center justify-between gap-3 px-1">
            <div>
              <p className="text-xs font-semibold tracking-wide text-muted-foreground">{range.label}</p>
              <h2 id="recent-movements-title" className="font-serif text-xl text-brand">Movimentações</h2>
            </div>
            <Link
              to="/movimentacoes"
              className="min-h-11 rounded-xl px-3 text-sm font-semibold text-brand transition-colors hover:bg-brand/5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50"
            >
              Ver todas
            </Link>
          </div>

          <div className="mt-2 flex min-h-14 items-center justify-between rounded-2xl bg-card px-4 py-3 shadow-(--shadow-soft)">
            <span className="text-sm font-semibold text-foreground">Saldo acumulado</span>
            <span className={"text-base font-bold tabular-nums " + (monthBalance < 0 ? "text-expense-fg" : "text-income-fg")}>
              {brl(monthBalance)}
            </span>
          </div>

          {isLoading ? (
            <p className="rounded-2xl bg-card px-4 py-5 text-center text-sm text-muted-foreground" role="status">Carregando movimentações…</p>
          ) : recentMovements.length === 0 ? (
            <p className="mt-2 rounded-2xl bg-card px-4 py-5 text-center text-sm text-muted-foreground">
              {isForecast ? "Sem lançamentos programados para este mês." : "Nenhuma movimentação neste mês."}
            </p>
          ) : (
            <ul className="mt-2 flex flex-col gap-2" aria-label="Movimentações recentes">
              {recentMovements.map((item) => {
                const category = cats.find((entry) => entry.id === item.category_id);
                const owner = item.user_id === couple?.userId
                  ? "Você"
                  : item.user_id === couple?.partner?.id
                    ? firstName(couple.partner)
                    : "Compartilhado";
                const itemDate = fromISO(item.transaction_date).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
                return (
                  <li key={item.id}>
                    <Link
                      to="/movimentacoes"
                      aria-label={"Abrir histórico: " + (item.description || category?.name || "movimentação")}
                      className="grid min-h-[76px] w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-[18px] bg-card px-3 py-2.5 shadow-(--shadow-soft) transition-transform active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100"
                    >
                      <CategoryIcon color={category?.color ?? "#7A7468"} path={category?.icon ?? ""} />
                      <span className="min-w-0">
                        <span className="block truncate text-[15px] font-semibold text-foreground">{item.description || category?.name || "Movimentação"}</span>
                        <span className="block truncate text-[12px] text-muted-foreground">
                          {itemDate} · {category?.name ?? "Outros"} · {owner}
                          {item.is_recurring ? " · Fixo" : ""}
                          {item.installment_total ? " · Parcela " + item.installment_number + "/" + item.installment_total : ""}
                        </span>
                        <span className={"mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold " + (item.paid ? "bg-income-bg text-income-fg" : "bg-cream text-muted-foreground")}>
                          {statusLabel(item.type, item.paid)}
                        </span>
                      </span>
                      <span className={"whitespace-nowrap rounded-[10px] px-2.5 py-1.5 text-[13px] font-bold tabular-nums " + (item.type === "expense" ? "bg-expense-bg text-expense-fg" : "bg-income-bg text-income-fg")}>
                        {item.type === "expense" ? "−" : "+"}{brl(item.amount_cents)}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {couple && !couple.partner && (
          <Link to="/casal" className="mx-5 mt-3.5 rounded-[18px] bg-income-bg px-4 py-2.5 text-center text-sm font-semibold text-income-fg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50">
            Conecte seu parceiro para compartilharem as finanças →
          </Link>
        )}
      </div>

      {createPortal(
        <div
          className="pointer-events-none fixed inset-x-0 z-50 mx-auto w-full max-w-[480px] px-4"
          style={{ bottom: "calc(72px + env(safe-area-inset-bottom))" }}
        >
          <button
            type="button"
            aria-label="Novo lançamento"
            aria-haspopup="dialog"
            aria-expanded={open}
            title="Novo lançamento"
            onClick={() => setOpen(true)}
            className="pointer-events-auto ml-auto flex size-14 shrink-0 items-center justify-center rounded-full bg-brand-mint text-brand shadow-(--shadow-fab) transition-transform duration-150 hover:scale-[1.02] active:scale-[0.96] motion-reduce:transition-none motion-reduce:hover:scale-100 motion-reduce:active:scale-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        </div>,
        document.body,
      )}

      <TransactionDialog open={open} onOpenChange={setOpen} initialType={tipo === "d" ? "expense" : "income"} />
    </main>
  );
}
