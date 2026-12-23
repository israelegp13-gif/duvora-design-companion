import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useRef, useState, type TouchEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useCountUp } from "@/hooks/use-count-up";
import { createPortal } from "react-dom";
import { DesktopDashboard } from "@/components/app/DesktopDashboard";
import { GettingStartedCard } from "@/components/app/GettingStartedCard";
import { NotificationsBell } from "@/components/app/NotificationsBell";
import { SharedGoalsCarousel } from "@/components/app/SharedGoalsCarousel";
import { TransactionDialog } from "@/components/app/TransactionDialog";
import { useDevice } from "@/hooks/use-device";
import { useBalanceVisibility } from "@/hooks/use-balance-visibility";
import { useAccounts, useCategories, useCouple, useTransactions } from "@/lib/data";
import { brl, byCategory, forecast, fromISO, inRange, todayISO, toISO, totals } from "@/lib/finance";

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
  const [balancesHidden, setBalancesHidden] = useBalanceVisibility();
  const { isDesktop } = useDevice();
  const touchStartX = useRef<number | null>(null);
  const { data: couple } = useCouple();
  const { data: cats = [] } = useCategories();
  const { data: txs = [], isLoading, isError } = useTransactions(couple?.coupleId);
  const { data: accData } = useAccounts(couple?.coupleId);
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
    const target = event.target;
    if (target instanceof Element && target.closest("[data-category-carousel]")) {
      touchStartX.current = null;
      return;
    }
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
  const animatedCenterValue = useCountUp(centerValue, 650);
  const animatedBalanceValue = useCountUp(t.balance, 650);
  const centerPercent = selectedCategory && total > 0 ? Math.round((selectedCategory.cents / total) * 100) : null;
  const balanceLabel = isForecast ? "SALDO PREVISTO" : "SALDO DO MÊS";
  const goalContributionsInPeriod = monthOffset > 0 ? 0 : (accData?.contributions ?? [])
    .filter((contribution) => contribution.contribution_date >= range.from && contribution.contribution_date <= (monthOffset === 0 ? today : range.to))
    .reduce((sum, contribution) => sum + contribution.amount_cents, 0);
  const adjustedBalance = t.balance - goalContributionsInPeriod;
  const animatedAdjustedBalance = useCountUp(adjustedBalance, 650);
  const balanceValue = isLoading || isError ? "—" : balancesHidden ? "R$ ••••" : brl(animatedAdjustedBalance);
  const emptyMessage = isForecast
    ? "Sem lançamentos programados para este mês."
    : "Nenhuma " + (tipo === "d" ? "despesa" : "receita") + " neste mês. Toque no + para registrar.";

  // Desktop: painel de visão geral (a tela abaixo é a versão de celular e tablet)
  if (isDesktop) return <DesktopDashboard />;

  return (
    <main className="bg-cream">
      <div className="mx-auto flex w-full app-w flex-col">
        <header className="relative flex flex-col items-center gap-1.5 rounded-b-[32px] bg-brand px-6 pt-6 pb-16">
          <div className="absolute top-3 right-3">
            <NotificationsBell />
          </div>
          <span className="text-[13px] font-semibold tracking-[3px] text-brand-soft">{balanceLabel}</span>
          <div className="flex items-center justify-center gap-2">
            <button type="button" onClick={() => setBalancesHidden((value) => !value)} aria-pressed={balancesHidden} aria-label={balancesHidden ? "Mostrar saldos" : "Ocultar saldos"} title={balancesHidden ? "Mostrar saldos" : "Ocultar saldos"} className="grid size-9 place-items-center rounded-full text-brand-soft transition-colors hover:bg-white/10 hover:text-primary-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-mint">
              {balancesHidden ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
            </button>
            <span className="font-serif text-[40px] tabular-nums text-primary-foreground">{balanceValue}</span>
          </div>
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
          className="relative mx-5 -mt-10 flex h-[488px] flex-col gap-3 overflow-hidden rounded-3xl bg-card px-4 pt-4 pb-4 shadow-(--shadow-float) touch-pan-y"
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

          <div className="flex h-9 shrink-0 items-center justify-center">
            {monthOffset !== 0 ? (
              <button
                type="button"
                onClick={() => goToMonth(0)}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-brand/10 bg-brand/[0.06] px-3 text-xs font-semibold text-brand shadow-sm transition-[background-color,transform] duration-150 hover:bg-brand/10 active:scale-[0.98] motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50"
              >
                <svg viewBox="0 0 20 20" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 10a6 6 0 1 0 1.76-4.24L4 7.5" />
                  <path d="M4 3.8v3.7h3.7" />
                </svg>
                Voltar ao mês atual
              </button>
            ) : (
              <span className="text-[10px] font-semibold uppercase tracking-[1.7px] text-muted-foreground/75">Destaque do período</span>
            )}
          </div>

          <div className="flex h-10 shrink-0 items-center">
            {isForecast ? (
              <p className="w-full rounded-xl bg-income-bg px-3 py-2 text-center text-xs leading-relaxed text-income-fg">
                Previsão baseada em lançamentos programados e recorrentes.
              </p>
            ) : (
              (() => {
                const highlight = rows.reduce<(typeof rows)[number] | null>(
                  (best, row) => !best || row.cents > best.cents ? row : best,
                  null,
                );
                return highlight ? (
                  <div className="flex w-full items-center gap-2.5 rounded-xl border border-border/70 bg-secondary/35 px-3 py-2">
                    <span className="size-2.5 shrink-0 rounded-full ring-4 ring-white/70" style={{ backgroundColor: highlight.color }} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate text-xs font-medium text-muted-foreground">
                      {highlight.name}
                      <span className="ml-1.5 text-[10px]">· {total > 0 ? Math.round((highlight.cents / total) * 100) : 0}%</span>
                    </span>
                    <span className="shrink-0 text-xs font-semibold tabular-nums text-foreground">{balancesHidden ? "R$ ••••" : brl(highlight.cents)}</span>
                  </div>
                ) : (
                  <p className="w-full rounded-xl bg-secondary/60 px-3 py-2 text-center text-xs text-muted-foreground">
                    Seu resumo do mês aparece aqui.
                  </p>
                );
              })()
            )}
          </div>

          <div className="flex flex-col items-center pt-1">
            <div className="relative mx-auto aspect-square h-[196px] w-[196px] shrink-0">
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
                      className="transition-[stroke-dasharray,stroke-dashoffset,opacity] duration-700 ease-out motion-reduce:transition-none"
                    />
                  ))}
                </g>
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-8 text-center" aria-live="polite" aria-atomic="true">
                <span className="max-w-full truncate text-[11px] font-medium text-muted-foreground">{centerLabel}</span>
                <span className="mt-0.5 font-serif text-[21px] tabular-nums leading-tight text-foreground">{isForecast && rows.length === 0 && !isLoading && !isError ? "—" : balancesHidden ? "R$ ••••" : brl(animatedCenterValue)}</span>
                {centerPercent != null && <span className="mt-0.5 text-[11px] tabular-nums text-muted-foreground">{centerPercent}% do total</span>}
              </div>
            </div>
          </div>

          <div className="h-[72px] shrink-0 overflow-hidden" aria-live="polite">
            {isLoading ? (
              <p className="flex h-full items-center justify-center text-center text-xs text-muted-foreground" role="status">Carregando categorias…</p>
            ) : isError ? (
              <p className="flex h-full items-center justify-center rounded-xl bg-expense-bg px-3 text-center text-xs text-expense-fg" role="alert">
                Não foi possível carregar os dados. Tente novamente em instantes.
              </p>
            ) : rows.length === 0 ? (
              <p className="flex h-full items-center justify-center rounded-xl bg-secondary/60 px-3 text-center text-xs text-muted-foreground">{emptyMessage}</p>
            ) : (
              <ul data-category-carousel className="flex h-full snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Categorias e valores">
                {rows.map((row) => {
                  const percent = total > 0 ? Math.round((row.cents / total) * 100) : 0;
                  const selected = selectedCategoryId === row.category_id;
                  return (
                    <li key={row.category_id} className="h-full w-[154px] shrink-0 snap-start">
                      <button
                        type="button"
                        aria-label={row.name + ", " + (balancesHidden ? "valor oculto" : brl(row.cents)) + ", " + percent + "% do total"}
                        aria-pressed={selected}
                        onClick={() => setSelectedCategoryId(selected ? null : row.category_id)}
                        className={"group flex h-full w-full items-center gap-2 rounded-2xl border px-3 text-left transition-[background-color,border-color,transform] duration-200 hover:-translate-y-0.5 active:scale-[0.98] motion-reduce:transform-none motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50 " +
                          (selected ? "border-brand/20 bg-brand/10 shadow-sm" : "border-border/70 bg-secondary/35 hover:bg-secondary/70")}
                      >
                        <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full ring-4 ring-white/70" style={{ backgroundColor: row.color }} />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-xs font-semibold text-foreground">{row.name}</span>
                          <span className="mt-1 truncate text-[11px] tabular-nums text-muted-foreground">{balancesHidden ? "R$ ••••" : brl(row.cents)} · {percent}%</span>
                        </span>
                        <span aria-hidden="true" className={"size-4 shrink-0 rounded-full border transition-colors " + (selected ? "border-brand bg-brand" : "border-muted-foreground/30 bg-transparent")}>
                          {selected && <svg viewBox="0 0 16 16" className="size-full p-0.5 text-white" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 8 3 3 7-7" /></svg>}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        <GettingStartedCard />

        <SharedGoalsCarousel />

        {couple && !couple.partner && (
          <Link to="/casal" className="mx-5 mt-3.5 rounded-[18px] bg-income-bg px-4 py-2.5 text-center text-sm font-semibold text-income-fg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50">
            Conecte seu parceiro para compartilharem as finanças →
          </Link>
        )}
      </div>

      {createPortal(
        <div
          className="fab-wrap"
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
