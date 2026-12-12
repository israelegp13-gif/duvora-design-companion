import { Link } from "@tanstack/react-router";
import { Home, List, Settings, Target, TrendingUp } from "lucide-react";

const ITEMS = [
  { to: "/inicio", label: "Início", Icon: Home },
  { to: "/movimentacoes", label: "Movimentações", Icon: List },
  { to: "/previsao", label: "Relatório", Icon: TrendingUp },
  { to: "/objetivos", label: "Objetivos", Icon: Target },
  { to: "/configuracoes", label: "Configurações", Icon: Settings },
] as const;

// Celular e tablet: barra fixa embaixo. No desktop (lg) quem navega é a DesktopSidebar.
export function BottomNav() {
  return (
    <nav aria-label="Navegação principal" className="fixed inset-x-0 bottom-0 z-40 border-t border-track bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto grid max-w-[480px] grid-cols-5 md:max-w-[640px]">
        {ITEMS.map(({ to, label, Icon }) => (
          <li key={to}>
            <Link
              to={to}
              aria-label={label}
              className="relative flex min-h-[64px] flex-col items-center justify-center gap-0.5 px-1 py-2 text-muted-foreground transition-colors duration-200 motion-reduce:transition-none"
              activeProps={{
                className: "text-brand [&>span:first-child]:bg-brand/10 [&>span:first-child]:text-brand [&>span:last-child]:font-semibold",
                "aria-current": "page",
              }}
            >
              <span className="grid size-8 place-items-center rounded-full text-current transition-[background-color,color] duration-200 motion-reduce:transition-none">
                <Icon aria-hidden="true" className="size-[21px]" />
              </span>
              <span className="max-w-full text-center text-[10px] leading-tight">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
