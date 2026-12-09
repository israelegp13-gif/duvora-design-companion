import { Link } from "@tanstack/react-router";
import { Home, List, Settings, Target, TrendingUp } from "lucide-react";

const ITEMS = [
  { to: "/inicio", label: "Início", Icon: Home },
  { to: "/movimentacoes", label: "Movimentações", Icon: List },
  { to: "/previsao", label: "Relatório", Icon: TrendingUp },
  { to: "/objetivos", label: "Objetivos", Icon: Target },
  { to: "/configuracoes", label: "Configurações", Icon: Settings },
] as const;

export function BottomNav() {
  return (
    <nav aria-label="Navegação principal" className="fixed inset-x-0 bottom-0 z-40 border-t border-track bg-card pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto grid max-w-[480px] grid-cols-5">
        {ITEMS.map(({ to, label, Icon }) => (
          <li key={to}>
            <Link
              to={to}
              className="relative flex min-h-[64px] flex-col items-center justify-center gap-0.5 text-[12px] font-semibold text-muted-foreground transition-colors duration-200 motion-reduce:transition-none"
              activeProps={{
                className: "text-brand [&>span:first-child]:scale-105 [&>span:first-child]:bg-brand/10 [&>span:first-child]:text-brand [&>span:last-child]:opacity-100",
                "aria-current": "page",
              }}
            >
              <span className="grid size-8 place-items-center rounded-full text-current transition-[background-color,transform,color] duration-200 motion-reduce:transition-none">
                <Icon className="size-[21px] transition-transform duration-200 motion-reduce:transition-none" />
              </span>
              <span>{label}</span>
              <span aria-hidden="true" className="absolute bottom-1 size-1 rounded-full bg-brand opacity-0 transition-opacity duration-200 motion-reduce:transition-none" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
