import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/app/PageHeader";
import { TransactionDialog } from "@/components/app/TransactionDialog";
import { useCategories, useCouple, useTransactions } from "@/lib/data";
import { brl, forecast, fromISO, todayISO } from "@/lib/finance";

export const Route = createFileRoute("/_authenticated/previsao")({
  head: () => ({ meta: [{ title: "Previsão — Duvora" }, { name: "description", content: "Saldo projetado do casal para os próximos dias." }, { property: "og:title", content: "Previsão — Duvora" }, { property: "og:description", content: "Saldo projetado do casal para os próximos dias." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: Forecast,
});

const RANGES = [7, 15, 30] as const;

function Forecast() {
  const { data: couple } = useCouple();
  const { data: cats = [] } = useCategories();
  const { data: txs = [], isLoading } = useTransactions(couple?.coupleId);
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const [open, setOpen] = useState(false);
  const f = useMemo(() => forecast(txs, todayISO(), days), [txs, days]);
  const max = Math.max(f.current, f.futureIncome, f.futureExpense, Math.abs(f.projected), 1);
  const bars = [
    { label: "Saldo atual", v: f.current, cls: "bg-brand" },
    { label: "Receitas futuras", v: f.futureIncome, cls: "bg-income-fg" },
    { label: "Despesas futuras", v: f.futureExpense, cls: "bg-expense-fg" },
  ];

  return (
    <main className="mx-auto w-full max-w-[480px]">
      <PageHeader eyebrow={`SALDO PROJETADO · ${days} DIAS`} title={brl(f.projected)}>
        <p className="text-sm text-brand-soft">até {fromISO(f.until).toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}</p>
      </PageHeader>
      <section className="mx-5 -mt-5 flex flex-col gap-3 rounded-3xl bg-card px-4 pt-3 pb-5 shadow-(--shadow-float)">
        <div className="flex justify-around">
          {RANGES.map((r) => (
            <button key={r} type="button" aria-pressed={days === r} onClick={() => setDays(r)} className={`min-h-11 border-b-[3px] px-1.5 text-[15px] font-semibold ${days === r ? "border-brand text-brand" : "border-transparent text-muted-foreground"}`}>
              Próximos {r} dias
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-3">
          {bars.map((b) => (
            <div key={b.label}>
              <div className="flex justify-between text-[15px]">
                <span className="text-muted-foreground">{b.label}</span>
                <span className="font-bold text-foreground">{brl(b.v)}</span>
              </div>
              <div className="mt-1 h-3 rounded-full bg-track">
                <div className={`h-3 rounded-full ${b.cls} transition-all duration-500`} style={{ width: `${Math.max(0, (Math.abs(b.v) / max) * 100)}%` }} />
              </div>
            </div>
          ))}
          <div className="flex items-center justify-between rounded-2xl bg-cream px-4 py-3">
            <span className="font-semibold text-foreground">Saldo projetado</span>
            <span className={`font-serif text-[22px] ${f.projected < 0 ? "text-expense-fg" : "text-brand"}`}>{brl(f.projected)}</span>
          </div>
          <p className="text-center text-xs text-muted-foreground">Saldo atual + receitas futuras − despesas futuras</p>
        </div>
      </section>

      <h2 className="px-6 pt-5 pb-2 font-serif text-xl text-foreground">Próximos lançamentos</h2>
      <ul className="flex flex-col gap-2 px-5 pb-5">
        {!isLoading && f.items.length === 0 && (
          <li className="flex flex-col items-center gap-3 rounded-[18px] bg-card px-4 py-6 text-center">
            <p className="text-foreground">Nenhuma receita ou despesa programada para os próximos {days} dias.</p>
            <p className="text-sm text-muted-foreground">Registrem as próximas contas e recebimentos com uma data futura ou marcados para repetir.</p>
            <button type="button" onClick={() => setOpen(true)} className="min-h-11 rounded-2xl bg-brand px-5 font-bold text-primary-foreground">Programar lançamento</button>
          </li>
        )}
        {f.items.map(({ tx, date }) => {
          const c = cats.find((x) => x.id === tx.category_id);
          return (
            <li key={tx.id + date} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-[18px] bg-card px-3 py-2.5">
              <span className="flex w-11 flex-col items-center leading-none">
                <span className="font-serif text-xl text-brand">{fromISO(date).getDate()}</span>
                <span className="text-[11px] uppercase text-muted-foreground">{fromISO(date).toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}</span>
              </span>
              <span className="min-w-0 truncate font-semibold text-foreground">{("description" in tx && (tx as { description: string }).description) || c?.name}{tx.is_recurring ? " ↻" : ""}</span>
              <span className={`rounded-[10px] px-2.5 py-1.5 text-[15px] font-bold ${tx.type === "expense" ? "bg-expense-bg text-expense-fg" : "bg-income-bg text-income-fg"}`}>
                {tx.type === "expense" ? "−" : "+"}{brl(tx.amount_cents)}
              </span>
            </li>
          );
        })}
      </ul>
      <TransactionDialog open={open} onOpenChange={setOpen} />
    </main>
  );
}
