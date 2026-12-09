import { useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BadgePercent, CarFront, HeartPulse, House, Laptop, Music2, Plane, Plus, ShieldCheck, Sparkles, Target, Wallet, type LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCouple } from "@/lib/data";
import { brl } from "@/lib/finance";

type Goal = {
  id: string;
  name: string;
  scope: "couple" | "individual";
  target_cents: number;
  current_cents: number;
  icon: string;
  target_date: string | null;
  completed_at: string | null;
};
type Mode = "peek" | "paging" | "hero" | "free";
type Suggestion = { title: string; subtitle: string; icon: LucideIcon; colors: string; idea: string; goalIcon: "plane" | "home" | "car" | "wallet" | "shield" | "sparkles" | "target" };
const SUGGESTIONS: Suggestion[] = [
  { title: "Finanças", subtitle: "Uma reserva para o futuro", icon: Wallet, colors: "from-[#315a4b] to-[#17392f]", idea: "Meus primeiros 10 mil", goalIcon: "wallet" },
  { title: "Viagens", subtitle: "O próximo destino de vocês", icon: Plane, colors: "from-[#476c9b] to-[#273e64]", idea: "Viagem", goalIcon: "plane" },
  { title: "Música", subtitle: "Shows, festivais e experiências", icon: Music2, colors: "from-[#75568d] to-[#433355]", idea: "Festa ou show", goalIcon: "sparkles" },
  { title: "Ofertas", subtitle: "Uma compra planejada a dois", icon: BadgePercent, colors: "from-[#b26b46] to-[#733c2b]", idea: "Compras especiais", goalIcon: "wallet" },
  { title: "Saúde", subtitle: "Bem-estar para a vida de vocês", icon: HeartPulse, colors: "from-[#398270] to-[#205448]", idea: "Cuidar da saúde", goalIcon: "shield" },
  { title: "Tecnologia", subtitle: "Uma novidade para compartilhar", icon: Laptop, colors: "from-[#586b83] to-[#303d52]", idea: "Novo celular ou computador", goalIcon: "target" },
];
const MODES: { id: Mode; label: string; description: string }[] = [
  { id: "peek", label: "Com Espiada", description: "Deixe o próximo plano à vista para convidar a explorar mais." },
  { id: "paging", label: "Tela Cheia", description: "Dê foco total a cada objetivo e avance um de cada vez." },
  { id: "hero", label: "Destaque Central", description: "Aproxime o plano em foco e deixe os outros em segundo plano." },
  { id: "free", label: "Rolagem Contínua", description: "Percorra vários planos livremente, como uma faixa de stories." },
];
const GOAL_ICONS: Record<string, LucideIcon> = {
  plane: Plane, home: House, car: CarFront, wallet: Wallet, shield: ShieldCheck, sparkles: Sparkles, target: Target,
};

export function SharedGoalsCarousel() {
  const { data: couple } = useCouple();
  const { data: goals = [], isLoading, isError } = useQuery({
    queryKey: ["goals", couple?.coupleId],
    enabled: !!couple?.coupleId,
    queryFn: async () => {
      if (!couple?.coupleId) return [] as Goal[];
      const { data, error } = await supabase
        .from("goals")
        .select("id,name,scope,target_cents,current_cents,icon,target_date,completed_at")
        .eq("couple_id", couple.coupleId)
        .eq("scope", "couple")
        .order("completed_at", { ascending: true, nullsFirst: true })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Goal[];
    },
  });
  const [mode, setMode] = useState<Mode>("peek");
  const [activeIndex, setActiveIndex] = useState(0);
  const rail = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const drag = useRef<{ startX: number; startScroll: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);

  const sharedGoals = useMemo(() => goals.slice(0, 6), [goals]);
  const activeMode = MODES.find((item) => item.id === mode)!;

  const updateActive = () => {
    const viewport = rail.current;
    if (!viewport || (mode !== "hero" && mode !== "paging")) return;
    const viewportRect = viewport.getBoundingClientRect();
    const center = mode === "paging" ? viewportRect.left + 1 : viewportRect.left + viewport.clientWidth / 2;
    let nearest = 0;
    let nearestDistance = Number.POSITIVE_INFINITY;
    cardRefs.current.forEach((card, index) => {
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const distance = Math.abs(rect.left + rect.width / 2 - center);
      if (distance < nearestDistance) {
        nearest = index;
        nearestDistance = distance;
      }
    });
    setActiveIndex((previous) => previous === nearest ? previous : nearest);
  };

  useEffect(() => {
    const viewport = rail.current;
    if (!viewport) return;
    viewport.scrollTo({ left: 0, behavior: "smooth" });
    setActiveIndex(0);
  }, [mode]);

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
      if (rail.current) rail.current.classList.remove("cursor-grabbing");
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
    event.currentTarget.classList.add("cursor-grabbing");
  };
  const preventDraggedClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!suppressClick.current) return;
    event.preventDefault();
    event.stopPropagation();
  };

  const modeControl = (
    <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-card p-1.5 shadow-(--shadow-soft)" role="group" aria-label="Modo de rolagem dos objetivos">
      {MODES.map((item) => (
        <button
          key={item.id}
          type="button"
          aria-pressed={mode === item.id}
          onClick={() => setMode(item.id)}
          className={"min-h-9 rounded-xl px-2 text-[11px] font-semibold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40 " + (mode === item.id ? "bg-brand text-primary-foreground" : "text-muted-foreground hover:bg-cream")}
        >
          {item.label}{item.id === "peek" ? " (Peek)" : item.id === "paging" ? " (Paging)" : ""}
        </button>
      ))}
    </div>
  );

  return (
    <section aria-labelledby="shared-goals-title" className="mt-5 overflow-hidden">
      <div className="mx-5 flex items-center justify-between gap-3 px-1">
        <div>
          <p className="text-xs font-semibold tracking-wide text-muted-foreground">PLANOS A DOIS</p>
          <h2 id="shared-goals-title" className="font-serif text-xl text-brand">Objetivos compartilhados</h2>
        </div>
        <Link to="/objetivos" className="flex min-h-11 shrink-0 items-center rounded-xl px-2 text-sm font-semibold text-brand focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50">
          Ver todos
        </Link>
      </div>

      <div className="mx-5 mt-2">{modeControl}</div>
      <p aria-live="polite" className="mx-6 mt-2 min-h-8 text-xs leading-relaxed text-muted-foreground">
        {activeMode.description}
      </p>

      {isLoading ? (
        <p className="mx-5 rounded-2xl bg-card px-4 py-5 text-center text-sm text-muted-foreground" role="status">Carregando objetivos…</p>
      ) : isError ? (
        <p className="mx-5 rounded-2xl bg-expense-bg px-4 py-5 text-center text-sm text-expense-fg" role="alert">Não foi possível carregar os objetivos.</p>
      ) : (
        <>
          <div
            ref={rail}
            onScroll={updateActive}
            onMouseDown={startDrag}
            onClickCapture={preventDraggedClick}
            className={"flex select-none gap-3 overflow-x-auto pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden " + (mode === "hero" ? "snap-x snap-mandatory" : mode === "paging" ? "snap-x snap-mandatory" : mode === "peek" ? "snap-x snap-mandatory pl-5" : "pl-5") + (mode === "free" || mode === "peek" || mode === "hero" ? " cursor-grab" : "")}
            style={{ touchAction: "pan-x pan-y" }}
            aria-label="Carrossel de objetivos compartilhados"
          >
            {sharedGoals.length > 0 ? (
              <>
                {mode === "hero" && <div aria-hidden="true" className="basis-[11%] shrink-0" />}
                {sharedGoals.map((goal, index) => {
                  const Icon = GOAL_ICONS[goal.icon] ?? Sparkles;
                  const percent = Math.min(100, Math.round(goal.current_cents / Math.max(1, goal.target_cents) * 100));
                  const focused = mode !== "hero" || activeIndex === index;
                  return (
                    <div
                      key={goal.id}
                      ref={(element) => { cardRefs.current[index] = element; }}
                      className={"shrink-0 transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none " + (mode === "paging" ? "basis-full snap-start" : mode === "free" ? "basis-[43%]" : mode === "hero" ? "basis-[78%] snap-center" : "basis-[80%] snap-start") + (mode === "hero" ? focused ? " scale-100 opacity-100" : " scale-[0.88] opacity-60" : "")}
                    >
                      <Link to="/objetivos" className="flex min-h-[158px] flex-col rounded-3xl bg-brand p-4 text-primary-foreground shadow-(--shadow-float) focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-mint" aria-label={goal.name + ", " + brl(goal.current_cents) + " de " + brl(goal.target_cents)}>
                        <div className="flex items-start justify-between gap-2">
                          <span className="flex size-10 items-center justify-center rounded-2xl bg-white/12 text-brand-mint"><Icon aria-hidden="true" className="size-5" /></span>
                          <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold">{goal.completed_at ? "Concluído" : "Em andamento"}</span>
                        </div>
                        <span className="mt-3 truncate font-serif text-lg">{goal.name}</span>
                        <span className="mt-1 text-xs text-brand-soft">{brl(goal.current_cents)} guardados de {brl(goal.target_cents)}</span>
                        <span className="mt-auto pt-3">
                          <span className="block h-1.5 overflow-hidden rounded-full bg-white/20"><span className="block h-full rounded-full bg-brand-mint" style={{ width: percent + "%" }} /></span>
                        </span>
                      </Link>
                    </div>
                  );
                })}
                {mode === "hero" && <div aria-hidden="true" className="basis-[11%] shrink-0" />}
              </>
            ) : (
              SUGGESTIONS.map((item, index) => {
                const Icon = item.icon;
                const focused = mode !== "hero" || activeIndex === index;
                return (
                  <div
                    key={item.title}
                    ref={(element) => { cardRefs.current[index] = element; }}
                    className={"shrink-0 transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none " + (mode === "paging" ? "basis-full snap-start" : mode === "free" ? "basis-[43%]" : mode === "hero" ? "basis-[78%] snap-center" : "basis-[80%] snap-start") + (mode === "hero" ? focused ? " scale-100 opacity-100" : " scale-[0.88] opacity-60" : "")}
                  >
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
          {mode === "paging" && (
            <div className="mt-1 flex items-center justify-center gap-1.5" aria-label={"Página " + (activeIndex + 1) + " de " + (sharedGoals.length || SUGGESTIONS.length)}>
              {Array.from({ length: sharedGoals.length || SUGGESTIONS.length }, (_, index) => (
                <button
                  key={index}
                  type="button"
                  aria-label={"Ir para objetivo " + (index + 1)}
                  aria-current={activeIndex === index ? "true" : undefined}
                  onClick={() => cardRefs.current[index]?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" })}
                  className={"size-2 rounded-full transition-colors " + (activeIndex === index ? "bg-brand" : "bg-brand/20")}
                />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
