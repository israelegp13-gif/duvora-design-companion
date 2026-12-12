import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Eye, EyeOff, PieChart, Plus, Target, TrendingDown, TrendingUp } from "lucide-react";
import { Logo } from "@/components/app/Logo";
import { GOAL_CARD_COLORS, GOAL_ICONS, useSharedGoals, type Goal } from "@/components/app/SharedGoalsCarousel";
import { NotificationsBell } from "@/components/app/NotificationsBell";
import { TransactionDialog } from "@/components/app/TransactionDialog";
import { firstName, useCouple, useLimits, useTransactions } from "@/lib/data";
import { brl, fromISO, inRange, spentThisMonth, todayISO, toISO, totals } from "@/lib/finance";

const cap = (s: string) => s.charAt(0).toLocaleUpperCase("pt-BR") + s.slice(1);
const pct = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const goalPercent = (g: Goal) => (g.target_cents > 0 ? Math.min(100, Math.round((g.current_cents / g.target_cents) * 100)) : 0);

function greeting(hour: number) {
  return hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
}

/** Variação percentual em relação ao período anterior; null quando não há base de comparação. */
function variation(current: number, previous: number) {
  return previous === 0 ? null : ((current - previous) / Math.abs(previous)) * 100;
}

function Card({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return <section className={"rounded-2xl border border-track bg-card p-6 shadow-sm " + className}>{children}</section>;
}

function Kpi({ label, value, icon, children }: { label: string; value: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs text-muted-foreground">{label}</p>
        {icon}
      </div>
      <p className="mt-5 text-[28px] leading-none font-semibold tabular-nums text-foreground">{value}</p>
      <div className="mt-4 text-[11px] text-muted-foreground">{children}</div>
    </Card>
  );
}

const iconBox = "grid size-8 place-items-center rounded-lg bg-secondary text-brand";

export function DesktopDashboard() {
  const { data: couple } = useCouple();
  const { data: txs = [], isLoading, isError } = useTransactions(couple?.coupleId);
  const { data: limits = [] } = useLimits(couple?.coupleId);
  const { data: goals = [] } = useSharedGoals();
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);

  const now = new Date();
  const today = todayISO();
  const names = [firstName(couple?.me, ""), firstName(couple?.partner, "")].filter(Boolean).join(" e ");
  const dateLabel = cap(new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(now));

  const data = useMemo(() => {
    const d = fromISO(today);
    const y = d.getFullYear();
    const m = d.getMonth();
    const first = toISO(new Date(y, m, 1));
    const prevFirst = new Date(y, m - 1, 1);
    const prevDays = new Date(y, m, 0).getDate();
    const prevEnd = toISO(new Date(y, m - 1, Math.min(d.getDate(), prevDays)));

    const current = totals(inRange(txs, first, today));
    const previous = totals(inRange(txs, toISO(prevFirst), prevEnd));
    const prevMonthName = new Intl.DateTimeFormat("pt-BR", { month: "long" }).format(prevFirst);

    const activeLimits = limits.filter((l) => l.limit_cents > 0);
    const limitTotal = activeLimits.reduce((sum, l) => sum + l.limit_cents, 0);
    const limitSpent = activeLimits.reduce((sum, l) => sum + spentThisMonth(txs, l.category_id, today), 0);

    // Últimos 6 meses (o mês atual vai até hoje)
    const months = Array.from({ length: 6 }, (_, k) => {
      const i = 5 - k;
      const start = new Date(y, m - i, 1);
      const end = i === 0 ? today : toISO(new Date(y, m - i + 1, 0));
      const t = totals(inRange(txs, toISO(start), end));
      const label = cap(new Intl.DateTimeFormat("pt-BR", { month: "short" }).format(start).replace(".", ""));
      return { label, receitas: t.income / 100, despesas: t.expense / 100 };
    });

    return { current, previous, prevMonthName, limitTotal, limitSpent, months };
  }, [txs, limits, today]);

  const money = (cents: number) => (isLoading || isError ? "—" : hidden ? "R$ ••••" : brl(cents));
  const compare = (cur: number, prev: number) => {
    const v = variation(cur, prev);
    if (isLoading || isError || v === null) return <span>Sem dados de {data.prevMonthName} para comparar</span>;
    const Icon = v >= 0 ? TrendingUp : TrendingDown;
    return (
      <span className="inline-flex items-center gap-1.5">
        <Icon aria-hidden="true" className="size-3.5" />
        {v >= 0 ? "+" : ""}{pct(v)}% em relação a {data.prevMonthName}
      </span>
    );
  };

  const budgetPct = data.limitTotal > 0 ? (data.limitSpent / data.limitTotal) * 100 : 0;
  const activeGoals = goals.filter((g) => !g.completed_at);
  const shownGoals = (activeGoals.length ? activeGoals : goals).slice(0, 3);
  const featured = activeGoals[0];
  const hasChartData = data.months.some((m) => m.receitas > 0 || m.despesas > 0);

  return (
    <main className="min-h-screen bg-cream px-10 py-8">
      <div className="mx-auto w-full max-w-[1400px]">
        <header className="flex items-start justify-between gap-6">
          <div>
            <p className="text-xs text-muted-foreground">{dateLabel}</p>
            <h1 className="mt-2 text-[32px] leading-tight font-medium text-foreground">
              {greeting(now.getHours())}{names ? ", " + names : ""}
            </h1>
            <p className="mt-2 text-xs text-muted-foreground">Um novo dia para cuidar do presente e sonhar com o futuro.</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="[&_button:hover]:bg-brand/10 [&_button]:text-brand">
              <NotificationsBell />
            </div>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setOpen(true)}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-brand px-6 text-sm font-semibold text-primary-foreground shadow-(--shadow-fab) transition-opacity hover:opacity-90 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2"
            >
              <Plus aria-hidden="true" className="size-4" />
              Novo lançamento
            </button>
          </div>
        </header>

        <section aria-label="Momento Duvora" className="relative mt-7 overflow-hidden rounded-2xl bg-brand px-8 py-7 text-primary-foreground">
          <p className="text-[11px] font-semibold tracking-wide text-brand-soft">MOMENTO DUVORA</p>
          {featured ? (
            <>
              <p className="mt-3 text-xl font-semibold">Vocês estão a caminho de “{featured.name}”.</p>
              <p className="mt-2 text-xs text-brand-soft">
                Já alcançaram <strong className="text-primary-foreground">{goalPercent(featured)}%</strong> da meta. Cada escolha juntos faz a diferença.
              </p>
            </>
          ) : (
            <>
              <p className="mt-3 text-xl font-semibold">Que tal criar o primeiro objetivo de vocês?</p>
              <p className="mt-2 text-xs text-brand-soft">
                Sonhar junto fica mais fácil com uma meta compartilhada. <Link to="/objetivos" className="font-semibold text-primary-foreground underline underline-offset-2">Criar objetivo</Link>
              </p>
            </>
          )}
          <Logo size={150} className="pointer-events-none absolute top-1/2 right-10 -translate-y-1/2 text-white/10" />
        </section>

        <div className="mt-6 grid grid-cols-4 gap-5">
          <Kpi
            label="Saldo do mês"
            value={money(data.current.balance)}
            icon={
              <button type="button" onClick={() => setHidden((v) => !v)} aria-pressed={hidden} aria-label={hidden ? "Mostrar valores" : "Ocultar valores"} className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50">
                {hidden ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
              </button>
            }
          >
            {compare(data.current.balance, data.previous.balance)}
          </Kpi>
          <Kpi label="Receitas do mês" value={money(data.current.income)} icon={<span className={iconBox}><ArrowDownLeft aria-hidden="true" className="size-4" /></span>}>
            {compare(data.current.income, data.previous.income)}
          </Kpi>
          <Kpi label="Despesas do mês" value={money(data.current.expense)} icon={<span className={iconBox}><ArrowUpRight aria-hidden="true" className="size-4" /></span>}>
            {compare(data.current.expense, data.previous.expense)}
          </Kpi>
          <Kpi
            label="Orçamento utilizado"
            value={data.limitTotal > 0 ? pct(budgetPct) + "%" : "—"}
            icon={<span className={iconBox}><PieChart aria-hidden="true" className="size-4" /></span>}
          >
            {data.limitTotal > 0 ? (
              <>
                <div className="h-1.5 overflow-hidden rounded-full bg-track" role="progressbar" aria-label="Orçamento utilizado" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(budgetPct))}>
                  <div className={"h-full rounded-full " + (budgetPct > 100 ? "bg-expense-fg" : "bg-brand")} style={{ width: Math.min(100, budgetPct) + "%" }} />
                </div>
                <p className="mt-2">de um planejamento de {hidden ? "R$ ••••" : brl(data.limitTotal)}</p>
              </>
            ) : (
              <Link to="/limites" className="font-semibold text-brand underline underline-offset-2">Defina limites por categoria</Link>
            )}
          </Kpi>
        </div>

        <div className="mt-6 grid grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)] gap-5">
          <Card>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-foreground">O dinheiro em movimento</h2>
                <p className="mt-1.5 text-xs text-muted-foreground">Um olhar para os últimos seis meses</p>
              </div>
              <ul className="flex items-center gap-4 text-[11px] text-muted-foreground" aria-label="Legenda do gráfico">
                <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2 rounded-full bg-brand" />Receitas</li>
                <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2 rounded-full bg-brand-mint" />Despesas</li>
              </ul>
            </div>
            <div className="mt-4 h-[280px]" role="img" aria-label="Gráfico de receitas e despesas dos últimos seis meses">
              {isLoading ? (
                <p className="grid h-full place-items-center text-xs text-muted-foreground">Carregando…</p>
              ) : !hasChartData ? (
                <p className="grid h-full place-items-center text-xs text-muted-foreground">Ainda não há lançamentos nos últimos seis meses.</p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.months} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                    <defs>
                      <linearGradient id="dv-receitas" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--brand)" stopOpacity={0.12} />
                        <stop offset="100%" stopColor="var(--brand)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} strokeDasharray="3 5" stroke="var(--track)" />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                    <YAxis width={48} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickFormatter={(v: number) => (v >= 1000 ? Math.round(v / 1000) + " mil" : String(v))} />
                    <Tooltip
                      formatter={(value: number, name: string) => [brl(Math.round(value * 100)), name === "receitas" ? "Receitas" : "Despesas"]}
                      contentStyle={{ borderRadius: 12, border: "1px solid var(--track)", fontSize: 12 }}
                    />
                    <Area type="monotone" dataKey="receitas" stroke="var(--brand)" strokeWidth={2} fill="url(#dv-receitas)" />
                    <Area type="monotone" dataKey="despesas" stroke="var(--brand-mint)" strokeWidth={2} strokeDasharray="5 5" fill="none" />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-foreground">Nossos objetivos</h2>
              <Link to="/objetivos" className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground hover:text-brand focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50">
                Ver todos <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
            {shownGoals.length === 0 ? (
              <p className="mt-6 rounded-xl bg-secondary/60 px-4 py-6 text-center text-xs text-muted-foreground">
                Nenhum objetivo ainda. <Link to="/objetivos" className="font-semibold text-brand underline underline-offset-2">Criar o primeiro</Link>
              </p>
            ) : (
              <ul className="mt-5 flex flex-col gap-5">
                {shownGoals.map((goal, i) => {
                  const Icon = GOAL_ICONS[goal.icon] ?? Target;
                  const p = goalPercent(goal);
                  return (
                    <li key={goal.id} className="flex items-center gap-4">
                      <span aria-hidden="true" className={"grid size-16 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white " + GOAL_CARD_COLORS[i % GOAL_CARD_COLORS.length]}>
                        <Icon className="size-7" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-3">
                          <p className="truncate text-sm font-semibold text-foreground">{goal.name}</p>
                          <span className="text-xs font-medium tabular-nums text-foreground">{p}%</span>
                        </div>
                        <p className="mt-1 text-[11px] tabular-nums text-muted-foreground">{hidden ? "R$ ••••" : brl(goal.current_cents)} de {hidden ? "R$ ••••" : brl(goal.target_cents)}</p>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-track" role="progressbar" aria-label={"Progresso de " + goal.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={p}>
                          <div className="h-full rounded-full bg-brand" style={{ width: p + "%" }} />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <TransactionDialog open={open} onOpenChange={setOpen} initialType="expense" />
    </main>
  );
}
