import { Link } from "@tanstack/react-router";
import { Home, List, Settings, Target, TrendingUp } from "lucide-react";
import { Logo } from "./Logo";

const ITEMS = [
  { to: "/inicio", label: "Início", Icon: Home },
  { to: "/movimentacoes", label: "Movimentações", Icon: List },
  { to: "/previsao", label: "Relatório", Icon: TrendingUp },
  { to: "/objetivos", label: "Objetivos", Icon: Target },
  { to: "/configuracoes", label: "Configurações", Icon: Settings },
] as const;

// Celular e tablet: barra fixa embaixo. Desktop (lg): barra lateral à esquerda.
export function BottomNav() {
  return (
    <nav aria-label="Navegação principal" className="fixed inset-x-0 bottom-0 z-40 border-t border-track bg-card pb-[env(safe-area-inset-bottom)] lg:top-0 lg:right-auto lg:w-60 lg:border-t-0 lg:border-r lg:pb-0">
      <div className="hidden items-center gap-2.5 px-6 pt-7 pb-5 text-brand lg:flex">
        <Logo size={44} />
        <span className="text-sm font-bold tracking-[3px]">DUVORA</span>
      </div>
      <ul className="mx-auto grid max-w-[480px] grid-cols-5 md:max-w-[640px] lg:flex lg:max-w-none lg:flex-col lg:gap-1 lg:px-3">
        {ITEMS.map(({ to, label, Icon }) => (
          <li key={to}>
            <Link
              to={to}
              aria-label={label}
              className="relative flex min-h-[64px] flex-col items-center justify-center gap-0.5 px-1 py-2 text-muted-foreground transition-colors duration-200 motion-reduce:transition-none lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-2xl lg:px-3 lg:hover:bg-brand/5"
              activeProps={{
                className: "text-brand [&>span:first-child]:bg-brand/10 [&>span:first-child]:text-brand [&>span:last-child]:font-semibold lg:bg-brand/10 lg:[&>span:first-child]:bg-transparent",
                "aria-current": "page",
              }}
            >
              <span className="grid size-8 place-items-center rounded-full text-current transition-[background-color,color] duration-200 motion-reduce:transition-none">
                <Icon aria-hidden="true" className="size-[21px]" />
              </span>
              <span className="max-w-full text-center text-[10px] leading-tight lg:text-left lg:text-sm">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
