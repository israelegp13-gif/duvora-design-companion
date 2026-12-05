import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Duvora — Início" },
      { name: "description", content: "Veja o saldo do período e seus gastos por categoria." },
      { property: "og:title", content: "Duvora — Início" },
      { property: "og:description", content: "Veja o saldo do período e seus gastos por categoria." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type Tipo = "d" | "r";
type Per = "d" | "w" | "m" | "a";
type Cat = { name: string; amount: number; color: string; path: string };

// Category colors are chart data, not theme tokens.
const DESPESAS: Cat[] = [
  { name: "Moradia", amount: 1200, color: "#1F4D3F", path: "M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" },
  { name: "Mercado", amount: 320.5, color: "#2F7D5B", path: "M5 9h14l-1.5 9h-11zM9 9l2-5M15 9l-2-5" },
  { name: "Alimentação", amount: 180, color: "#A8512F", path: "M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M16 3c-2 2-2 6 0 8v10" },
  { name: "Transporte", amount: 120, color: "#B07A12", path: "M5 5h14v11H5zM5 11h14M8 19v-3M16 19v-3" },
  { name: "Lazer", amount: 90, color: "#C0603A", path: "M9 18V5l11-2v13M9 18a3 3 0 1 1-3-3M20 16a3 3 0 1 1-3-3" },
];
const RECEITAS: Cat[] = [
  { name: "Salário", amount: 4500, color: "#1F6B45", path: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v10M9.5 9.5c0-1 1-1.5 2.5-1.5s2.5.6 2.5 1.6-1 1.4-2.5 1.8-2.5.8-2.5 1.8 1 1.6 2.5 1.6 2.5-.6 2.5-1.5" },
  { name: "Freelance", amount: 600, color: "#2F7D5B", path: "M4 6h16v10H4zM2 19h20" },
];

const FACTOR: Record<Per, number> = { d: 1 / 30, w: 7 / 30, m: 1, a: 12 };
const DATE_LABEL: Record<Per, string> = { d: "Hoje, 4 de dezembro", w: "Esta semana", m: "Dezembro de 2026", a: "2026" };
const PERIODS: [Per, string][] = [["d", "Dia"], ["w", "Semana"], ["m", "Mês"], ["a", "Ano"]];

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const C = 2 * Math.PI * 60;

function Index() {
  const [tipo, setTipo] = useState<Tipo>("d");
  const [per, setPer] = useState<Per>("m");
  const f = FACTOR[per];
  const sum = (a: Cat[]) => a.reduce((t, x) => t + x.amount, 0) * f;
  const ds = tipo === "d" ? DESPESAS : RECEITAS;
  const tot = sum(ds);
  let cum = 0;
  const segs = ds.map((x) => {
    const len = ((x.amount * f) / tot) * C;
    const g = Math.max(0, len - 2);
    const o = { color: x.color, dash: `${g} ${C - g}`, off: -cum };
    cum += len;
    return o;
  });

  return (
    <main className="min-h-screen bg-cream">
      <div className="mx-auto flex min-h-screen w-full max-w-[480px] flex-col">
        <header className="flex flex-col items-center gap-1.5 rounded-b-[32px] bg-brand px-6 pt-6 pb-16">
          <span className="text-[13px] font-semibold tracking-[3px] text-brand-soft">SALDO DO PERÍODO</span>
          <span className="font-serif text-[40px] text-primary-foreground">{brl(sum(RECEITAS) - sum(DESPESAS))}</span>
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
          <p className="text-center text-[15px] text-muted-foreground">{DATE_LABEL[per]}</p>
          <div className="relative flex justify-center">
            <svg width="210" height="210" viewBox="0 0 160 160" role="img" aria-label="Gráfico por categoria">
              <g transform="rotate(-90 80 80)">
                <circle cx="80" cy="80" r="60" fill="none" className="stroke-track" strokeWidth="26" />
                {segs.map((g, i) => (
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
            className="absolute right-4 bottom-4 flex size-14 items-center justify-center rounded-full bg-brand-mint text-brand shadow-(--shadow-fab) transition-transform hover:scale-105"
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        </section>

        <ul className="flex flex-col gap-2 px-5 pt-3.5 pb-5">
          {ds.map((x) => (
            <li key={x.name} className="flex items-center gap-3 rounded-[18px] bg-card px-3 py-2.5">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: x.color }}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" className="stroke-primary-foreground" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={x.path} />
                </svg>
              </span>
              <span className="min-w-0 flex-1 truncate text-base font-semibold text-foreground">{x.name}</span>
              <span className="text-sm text-muted-foreground">{Math.round(((x.amount * f) / tot) * 100)}%</span>
              <span className={`rounded-[10px] px-2.5 py-1.5 text-[15px] font-bold ${tipo === "d" ? "bg-expense-bg text-expense-fg" : "bg-income-bg text-income-fg"}`}>
                {brl(x.amount * f)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
