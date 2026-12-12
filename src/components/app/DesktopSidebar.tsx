import { Link } from "@tanstack/react-router";
import { ArrowLeftRight, BarChart3, Gauge, HeartHandshake, Landmark, LayoutGrid, Settings, Target } from "lucide-react";
import { Logo } from "./Logo";

const MAIN_ITEMS = [
  { to: "/inicio", label: "Visão geral", Icon: LayoutGrid },
  { to: "/movimentacoes", label: "Movimentações", Icon: ArrowLeftRight },
  { to: "/limites", label: "Limites", Icon: Gauge },
  { to: "/objetivos", label: "Objetivos", Icon: Target },
  { to: "/contas", label: "Contas bancárias", Icon: Landmark },
  { to: "/casal", label: "Nosso casal", Icon: HeartHandshake },
  { to: "/previsao", label: "Relatórios", Icon: BarChart3 },
] as const;

const linkClass = "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm text-muted-foreground transition-colors duration-150 hover:bg-brand/5 hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50 motion-reduce:transition-none";
const activeProps = { className: "bg-brand/10 font-semibold text-brand hover:bg-brand/10 hover:text-brand", "aria-current": "page" } as const;

// Desktop (lg): barra lateral. Celular e tablet usam a BottomNav.
export function DesktopSidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col overflow-y-auto border-r border-track bg-card lg:flex">
      <div className="px-6 pt-8 pb-6">
        <div className="flex items-center gap-2.5 text-brand">
          <Logo size={40} />
          <span className="text-[28px] leading-none font-bold tracking-tight">duvora</span>
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">O próximo capítulo é de vocês.</p>
      </div>

      <nav aria-label="Navegação principal" className="flex flex-1 flex-col px-4 pb-4">
        <p className="px-3 pb-2 text-[11px] font-medium tracking-wide text-muted-foreground">O ESPAÇO DE VOCÊS</p>
        <ul className="flex flex-col gap-1">
          {MAIN_ITEMS.map(({ to, label, Icon }) => (
            <li key={to}>
              <Link to={to} className={linkClass} activeProps={activeProps}>
                <Icon aria-hidden="true" className="size-5" />
                {label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-auto border-t border-track pt-3">
          <Link to="/configuracoes" className={linkClass} activeProps={activeProps}>
            <Settings aria-hidden="true" className="size-5" />
            Configurações
          </Link>
        </div>
      </nav>
    </aside>
  );
}
