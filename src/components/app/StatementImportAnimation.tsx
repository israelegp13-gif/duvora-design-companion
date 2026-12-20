import { ArrowDown, FileText, ShoppingBasket, Wallet, Zap } from "lucide-react";

const examples = [
  { label: "Mercado", detail: "Hoje · Alimentação", amount: "− R$ 86,40", icon: ShoppingBasket, tone: "expense" },
  { label: "Salário", detail: "Ontem · Receita", amount: "+ R$ 2.450,00", icon: Wallet, tone: "income" },
  { label: "Conta de luz", detail: "Ontem · Moradia", amount: "− R$ 142,80", icon: Zap, tone: "expense" },
] as const;

export function StatementImportAnimation() {
  return (
    <div role="img" className="statement-demo mt-4 overflow-hidden rounded-2xl bg-brand/5 px-3 py-3 sm:px-4" aria-label="Demonstração: o extrato é transformado em movimentações organizadas">
      <style>{`
        @keyframes duvora-paper-float { 0%, 100% { transform: translateY(0) rotate(-2deg); } 50% { transform: translateY(-5px) rotate(2deg); } }
        @keyframes duvora-import-path { to { stroke-dashoffset: -24; } }
        @keyframes duvora-import-row { 0%, 5% { opacity: 0; transform: translateY(10px) scale(.97); } 15%, 78% { opacity: 1; transform: translateY(0) scale(1); } 92%, 100% { opacity: .35; transform: translateY(-2px) scale(.99); } }
        .statement-paper { animation: duvora-paper-float 2.8s ease-in-out infinite; }
        .statement-path { stroke-dasharray: 4 5; animation: duvora-import-path 1.3s linear infinite; }
        .statement-row { opacity: 0; animation: duvora-import-row 4.8s ease-in-out infinite; }
        .statement-row:nth-child(1) { animation-delay: .25s; }
        .statement-row:nth-child(2) { animation-delay: .8s; }
        .statement-row:nth-child(3) { animation-delay: 1.35s; }
        @media (prefers-reduced-motion: reduce) {
          .statement-paper, .statement-path, .statement-row { animation: none !important; }
          .statement-row { opacity: 1; transform: none; }
        }
      `}</style>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-brand">Olha como é simples</p>
        <span className="rounded-full bg-brand/10 px-2 py-1 text-[10px] font-semibold text-brand">PDF → organização</span>
      </div>
      <div className="grid grid-cols-[64px_20px_minmax(0,1fr)] items-center gap-2 sm:grid-cols-[76px_28px_minmax(0,1fr)]">
        <div className="flex flex-col items-center gap-1.5">
          <div className="statement-paper flex size-12 items-center justify-center rounded-xl bg-brand text-primary-foreground shadow-sm sm:size-14">
            <FileText aria-hidden="true" className="size-6 sm:size-7" />
          </div>
          <span className="text-[10px] font-semibold text-muted-foreground">Seu extrato</span>
        </div>
        <div className="flex flex-col items-center gap-1 text-brand">
          <svg aria-hidden="true" viewBox="0 0 24 58" className="h-12 w-5 overflow-visible sm:h-14 sm:w-6">
            <path className="statement-path" d="M2 29 H18 M13 23 L19 29 L13 35" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <ArrowDown aria-hidden="true" className="size-3 opacity-60" />
        </div>
        <div className="min-w-0 space-y-1.5">
          {examples.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="statement-row flex min-w-0 items-center gap-2 rounded-xl bg-card px-2 py-2 shadow-sm sm:px-2.5">
                <span className={`flex size-7 shrink-0 items-center justify-center rounded-lg ${item.tone === "income" ? "bg-income-bg text-income-fg" : "bg-expense-bg text-expense-fg"}`}>
                  <Icon aria-hidden="true" className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[11px] font-semibold text-foreground">{item.label}</span>
                  <span className="block truncate text-[9px] text-muted-foreground">{item.detail}</span>
                </span>
                <span className={`shrink-0 text-[10px] font-bold tabular-nums ${item.tone === "income" ? "text-income-fg" : "text-expense-fg"}`}>{item.amount}</span>
              </div>
            );
          })}
        </div>
      </div>
      <p className="mt-3 text-center text-[11px] leading-relaxed text-muted-foreground">Os lançamentos aparecem organizados aqui, prontos para você conferir.</p>
    </div>
  );
}
