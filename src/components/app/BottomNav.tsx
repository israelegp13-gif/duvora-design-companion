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
              className="flex min-h-[60px] flex-col items-center justify-center gap-0.5 text-[12px] font-semibold text-muted-foreground"
              activeProps={{ className: "text-brand", "aria-current": "page" }}
            >
              <Icon className="size-[22px]" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
