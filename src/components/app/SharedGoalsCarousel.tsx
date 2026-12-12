import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type WheelEvent as ReactWheelEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BadgePercent, CarFront, HeartPulse, House, Laptop, Music2, Plane, Plus, ShieldCheck, Sparkles, Target, Wallet, type LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCouple } from "@/lib/data";
import { brl } from "@/lib/finance";

export type Goal = {
  id: string;
  name: string;
  target_cents: number;
  current_cents: number;
  icon: string;
  completed_at: string | null;
};
type Suggestion = {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  colors: string;
  idea: string;
  goalIcon: "plane" | "home" | "car" | "wallet" | "shield" | "sparkles" | "target";
};
const SUGGESTIONS: Suggestion[] = [
  { title: "Finanças", subtitle: "Uma reserva para o futuro", icon: Wallet, colors: "from-[#315a4b] to-[#17392f]", idea: "Meus primeiros 10 mil", goalIcon: "wallet" },
  { title: "Viagens", subtitle: "O próximo destino de vocês", icon: Plane, colors: "from-[#476c9b] to-[#273e64]", idea: "Viagem", goalIcon: "plane" },
  { title: "Música", subtitle: "Shows, festivais e experiências", icon: Music2, colors: "from-[#75568d] to-[#433355]", idea: "Festa ou show", goalIcon: "sparkles" },
  { title: "Ofertas", subtitle: "Uma compra planejada a dois", icon: BadgePercent, colors: "from-[#b26b46] to-[#733c2b]", idea: "Compras especiais", goalIcon: "wallet" },
  { title: "Saúde", subtitle: "Bem-estar para a vida de vocês", icon: HeartPulse, colors: "from-[#398270] to-[#205448]", idea: "Cuidar da saúde", goalIcon: "shield" },
  { title: "Tecnologia", subtitle: "Uma novidade para compartilhar", icon: Laptop, colors: "from-[#586b83] to-[#303d52]", idea: "Novo celular ou computador", goalIcon: "target" },
];
export const GOAL_ICONS: Record<string, LucideIcon> = {
  plane: Plane, home: House, car: CarFront, wallet: Wallet, shield: ShieldCheck, sparkles: Sparkles, target: Target,
};
export const GOAL_CARD_COLORS = [
  "from-[#315a4b] to-[#17392f]",
  "from-[#476c9b] to-[#273e64]",
  "from-[#75568d] to-[#433355]",
  "from-[#b26b46] to-[#733c2b]",
  "from-[#398270] to-[#205448]",
];

export function useSharedGoals() {
  const { data: couple } = useCouple();
  return useQuery({
    queryKey: ["goals", couple?.coupleId],
    enabled: !!couple?.coupleId,
    queryFn: async () => {
      if (!couple?.coupleId) return [] as Goal[];
      const { data, error } = await supabase
        .from("goals")
        .select("id,name,target_cents,current_cents,icon,completed_at")
        .eq("couple_id", couple.coupleId)
        .eq("scope", "couple")
        .order("completed_at", { ascending: true, nullsFirst: true })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Goal[];
    },
  });
}

export function SharedGoalsCarousel() {
  const { data: goals = [], isLoading, isError } = useSharedGoals();
  const [dragging, setDragging] = useState(false);
  const rail = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startX: number; startScroll: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const sharedGoals = useMemo(() => goals.slice(0, 5), [goals]);

  useEffect(() => {
    const move = (event: MouseEvent) => {
      const current = drag.current;
      const viewport = rail.current;
      if (!current || !viewport) return;
      const delta = event.clientX - current.startX;
      if (Math.abs(delta) > 4) current.moved = true;
      viewport.scrollLeft = current.startScroll - delta;
    };
    const up = () => {
      if (!drag.current) return;
      const moved = drag.current.moved;
      drag.current = null;
      setDragging(false);
      if (moved) {
        suppressClick.current = true;
        window.setTimeout(() => { suppressClick.current = false; }, 0);
      }
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
    return () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
  }, []);

  const startDrag = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    drag.current = { startX: event.clientX, startScroll: event.currentTarget.scrollLeft, moved: false };
    setDragging(true);
  };
  const preventDraggedClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!suppressClick.current) return;
    event.preventDefault();
    event.stopPropagation();
  };
  const handleWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    if (!event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
    event.currentTarget.scrollLeft += event.deltaY;
    event.preventDefault();
  };
  const handleRailKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    event.currentTarget.scrollBy({
      left: (event.key === "ArrowRight" ? 1 : -1) * event.currentTarget.clientWidth * 0.8,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  };

  return (
    <section aria-labelledby="shared-goals-title" className="mt-5 overflow-hidden">
      <div className="mx-5 flex items-center gap-3 px-1">
        <div>
          <p className="text-xs font-semibold tracking-wide text-muted-foreground">PLANOS A DOIS</p>
          <h2 id="shared-goals-title" className="font-serif text-xl text-brand">Objetivos compartilhados</h2>
        </div>
      </div>
      <p id="shared-goals-help" className="mx-6 mt-2 text-xs leading-relaxed text-muted-foreground">
        Deslize para explorar. No computador, foque esta área e use as setas esquerda e direita.
      </p>

      {isLoading ? (
        <p className="mx-5 mt-2 rounded-2xl bg-card px-4 py-5 text-center text-sm text-muted-foreground" role="status">Carregando objetivos…</p>
      ) : isError ? (
        <p className="mx-5 mt-2 rounded-2xl bg-expense-bg px-4 py-5 text-center text-sm text-expense-fg" role="alert">Não foi possível carregar os objetivos.</p>
      ) : (
        <div
          ref={rail}
          onMouseDown={startDrag}
          onClickCapture={preventDraggedClick}
          onWheel={handleWheel}
          onKeyDown={handleRailKeyDown}
          tabIndex={0}
          role="region"
          aria-labelledby="shared-goals-title"
          aria-describedby="shared-goals-help"
          className={"flex snap-x snap-mandatory select-none gap-3 overflow-x-auto px-5 pb-3 pt-1 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/40 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden " + (dragging ? "cursor-grabbing" : "cursor-grab")}
          style={{ touchAction: "pan-x pan-y" }}
        >
          {sharedGoals.length > 0 ? (
            <>
              {sharedGoals.map((goal, index) => {
                const Icon = GOAL_ICONS[goal.icon] ?? Sparkles;
                const percent = Math.min(100, Math.round(goal.current_cents / Math.max(1, goal.target_cents) * 100));
                return (
                  <div key={goal.id} className="basis-[80%] shrink-0 snap-start">
                    <Link
                      to="/objetivos"
                      className={"flex min-h-[158px] flex-col rounded-3xl bg-gradient-to-br p-4 text-white shadow-(--shadow-float) focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-mint " + GOAL_CARD_COLORS[index % GOAL_CARD_COLORS.length]}
                      aria-label={goal.name + ", " + brl(goal.current_cents) + " de " + brl(goal.target_cents)}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="flex size-10 items-center justify-center rounded-2xl bg-white/15 text-white"><Icon aria-hidden="true" className="size-5" /></span>
                        <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold">{goal.completed_at ? "Concluído" : "Em andamento"}</span>
                      </div>
                      <span className="mt-3 truncate font-serif text-lg">{goal.name}</span>
                      <span className="mt-1 text-xs text-white/75">{brl(goal.current_cents)} guardados de {brl(goal.target_cents)}</span>
                      <span className="mt-auto block h-1.5 overflow-hidden rounded-full bg-white/20 pt-0">
                        <span className="block h-full rounded-full bg-white" style={{ width: percent + "%" }} />
                      </span>
                    </Link>
                  </div>
                );
              })}
              <div className="basis-[80%] shrink-0 snap-start">
                <Link
                  to="/objetivos"
                  search={{ novo: true }}
                  className="flex min-h-[158px] flex-col items-start justify-center rounded-3xl border border-dashed border-brand/25 bg-card p-4 text-brand shadow-(--shadow-soft) focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40"
                >
                  <span className="flex size-10 items-center justify-center rounded-2xl bg-brand/10"><Plus aria-hidden="true" className="size-5" /></span>
                  <span className="mt-3 font-serif text-lg">Novo objetivo</span>
                  <span className="mt-1 text-xs text-muted-foreground">Criem o próximo plano juntos</span>
                </Link>
              </div>
            </>
          ) : (
            SUGGESTIONS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="basis-[80%] shrink-0 snap-start">
                  <Link
                    to="/objetivos"
                    search={{ novo: true, ideia: item.idea, icone: item.goalIcon }}
                    className={"relative flex min-h-[158px] flex-col overflow-hidden rounded-3xl bg-gradient-to-br p-4 text-white shadow-(--shadow-float) focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-mint " + item.colors}
                  >
                    <span aria-hidden="true" className="pointer-events-none absolute -right-5 -top-5 size-24 rounded-full border border-white/15" />
                    <span aria-hidden="true" className="pointer-events-none absolute -right-1 top-8 size-14 rounded-full border border-white/10" />
                    <span className="flex size-10 items-center justify-center rounded-2xl bg-white/15"><Icon aria-hidden="true" className="size-5" /></span>
                    <span className="mt-3 font-serif text-lg">{item.title}</span>
                    <span className="mt-1 text-xs text-white/75">{item.subtitle}</span>
                    <span className="mt-auto flex items-center gap-1 pt-2 text-xs font-bold">Criar objetivo <Plus aria-hidden="true" className="size-3.5" /></span>
                  </Link>
                </div>
              );
            })
          )}
        </div>
      )}
    </section>
  );
}
