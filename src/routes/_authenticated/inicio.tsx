import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { NotificationsBell } from "@/components/app/NotificationsBell";
import { TransactionDialog } from "@/components/app/TransactionDialog";
import { useCategories, useCouple, useTransactions } from "@/lib/data";
import { brl, byCategory, fromISO, inRange, periodRange, todayISO, totals, type Period } from "@/lib/finance";

export const Route = createFileRoute("/_authenticated/inicio")({
  head: () => ({
    meta: [
      { title: "Duvora — Início" },
      { name: "description", content: "Veja o saldo do período e seus gastos por categoria." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
      { property: "og:title", content: "Duvora — Início" },
      { property: "og:description", content: "Veja o saldo do período e seus gastos por categoria." },
    ],
  }),
  component: Index,
});

type Tipo = "d" | "r";
const PERIODS: [Period, string][] = [["d", "Dia"], ["w", "Semana"], ["m", "Mês"], ["a", "Ano"]];
const C = 2 * Math.PI * 60;

function dateLabel(p: Period, today: string) {
  const d = fromISO(today);
  if (p === "d") return `Hoje, ${d.toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}`;
  if (p === "w") return "Esta semana";
  if (p === "m") {
    const s = d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  return String(d.getFullYear());
}

function Index() {
  const [tipo, setTipo] = useState<Tipo>("d");
  const [per, setPer] = useState<Period>("m");
  const [open, setOpen] = useState(false);
  const { data: couple } = useCouple();
  const { data: cats = [] } = useCategories();
  const { data: txs = [], isLoading } = useTransactions(couple?.coupleId);
  const today = todayISO();

  const { t, rows, tot } = useMemo(() => {
    const [from, to] = periodRange(per, today);
    const list = inRange(txs, from, to);
    const t = totals(list);
    const type = tipo === "d" ? "expense" : "income";
    const rows = byCategory(list, type).map((r) => {
      const c = cats.find((x) => x.id === r.category_id);
      return { ...r, name: c?.name ?? "Outros", color: c?.color ?? "#7A7468", path: c?.icon ?? "" };
    });
    return { t, rows, tot: type === "expense" ? t.expense : t.income };
  }, [txs, cats, per, tipo, today]);

  let cum = 0;
  const segs = rows.map((x) => {
    const len = (x.cents / tot) * C;
    const g = rows.length > 1 ? Math.max(0, len - 2) : len;
    const o = { color: x.color, dash: `${g} ${C - g}`, off: -cum };
    cum += len;
    return o;
  });

  return (
    <main className="bg-cream">
      <div className="mx-auto flex w-full max-w-[480px] flex-col">
        <header className="relative flex flex-col items-center gap-1.5 rounded-b-[32px] bg-brand px-6 pt-6 pb-16">
          <div className="absolute top-3 right-3">
            <NotificationsBell />
          </div>
          <span className="text-[13px] font-semibold tracking-[3px] text-brand-soft">SALDO DO PERÍODO</span>
          <span className="font-serif text-[40px] text-primary-foreground">{brl(t.balance)}</span>
          <div className="mt-2 flex w-full" role="tablist">
            {([["d", "DESPESAS"], ["r", "RECEITAS"]] as [Tipo, string][]).map(([k, l]) => (
              <button
                key={k}
                role="tab"
                aria-selected={tipo === k}
                onClick={() => setTipo(k)}
                className={`min-h-[46px] flex-1 border-b-[3px] text-base font-bold tracking-[1px] ${
                  tipo === k ? "border-brand-mint text-primary-foreground" : "border-transparent text-brand-soft"
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </header>

        <section className="relative mx-5 -mt-10 flex flex-col gap-1.5 rounded-3xl bg-card px-4 pt-3.5 pb-[18px] shadow-(--shadow-float)">
          <div className="flex justify-between">
            {PERIODS.map(([k, l]) => (
              <button
                key={k}
                aria-pressed={per === k}
                onClick={() => setPer(k)}
                className={`min-h-11 border-b-[3px] px-1.5 text-[15px] font-semibold ${
                  per === k ? "border-brand text-brand" : "border-transparent text-muted-foreground"
                }`}
              >
                {l}
              </button>
            ))}
          </div>
          <p className="text-center text-[15px] text-muted-foreground">{dateLabel(per, today)}</p>
          <div className="relative flex justify-center">
            <svg width="210" height="210" viewBox="0 0 160 160" role="img" aria-label="Gráfico por categoria">
              <g transform="rotate(-90 80 80)">
                <circle cx="80" cy="80" r="60" fill="none" className="stroke-track" strokeWidth="26" />
                {tot > 0 && segs.map((g, i) => (
                  <circle key={i} cx="80" cy="80" r="60" fill="none" stroke={g.color} strokeWidth="26" strokeDasharray={g.dash} strokeDashoffset={g.off} className="transition-all duration-500" />
                ))}
              </g>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[13px] text-muted-foreground">{tipo === "d" ? "Despesas" : "Receitas"}</span>
              <span className="font-serif text-[22px] text-foreground">{brl(tot)}</span>
            </div>
          </div>
          <button
            type="button"
            aria-label="Novo lançamento"
            onClick={() => setOpen(true)}
            className="absolute right-4 bottom-4 flex size-14 items-center justify-center rounded-full bg-brand-mint text-brand shadow-(--shadow-fab) transition-transform hover:scale-105"
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        </section>

        {couple && !couple.partner && (
          <Link to="/casal" className="mx-5 mt-3.5 rounded-[18px] bg-income-bg px-4 py-2.5 text-center text-sm font-semibold text-income-fg">
            Conecte seu parceiro para compartilharem as finanças →
          </Link>
        )}

        <ul className="flex flex-col gap-2 px-5 pt-3.5 pb-5">
          {!isLoading && rows.length === 0 && (
            <li className="rounded-[18px] bg-card px-4 py-5 text-center text-muted-foreground">
              Nenhuma {tipo === "d" ? "despesa" : "receita"} neste período. Toque no + para registrar.
            </li>
          )}
          {rows.map((x) => (
            <li key={x.category_id} className="flex items-center gap-3 rounded-[18px] bg-card px-3 py-2.5">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: x.color }}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" className="stroke-primary-foreground" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={x.path} />
                </svg>
              </span>
              <span className="min-w-0 flex-1 truncate text-base font-semibold text-foreground">{x.name}</span>
              <span className="text-sm text-muted-foreground">{Math.round((x.cents / tot) * 100)}%</span>
              <span className={`rounded-[10px] px-2.5 py-1.5 text-[15px] font-bold ${tipo === "d" ? "bg-expense-bg text-expense-fg" : "bg-income-bg text-income-fg"}`}>
                {brl(x.cents)}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <TransactionDialog open={open} onOpenChange={setOpen} initialType={tipo === "d" ? "expense" : "income"} />
    </main>
  );
}
