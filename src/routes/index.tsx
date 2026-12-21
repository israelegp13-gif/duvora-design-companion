import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Bell,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Heart,
  MessageCircleHeart,
  PiggyBank,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { Logo } from "@/components/app/Logo";

export const Route = createFileRoute("/")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (data.user) throw redirect({ to: "/inicio", replace: true });
  },
  head: () => ({
    meta: [
      { title: "Duvora — Finanças a dois, com mais clareza" },
      { name: "description", content: "Organizem receitas, despesas, contas e objetivos. Acompanhem previsões e conversem melhor sobre decisões financeiras com a ajuda da Aura." },
      { property: "og:title", content: "Duvora — Finanças a dois" },
      { property: "og:description", content: "Duas vidas. Um caminho em comum. Organizem as finanças, alinhem prioridades e transformem assuntos difíceis em conversas construtivas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LandingPage,
});

type DemoType = "expense" | "income";
const demoMonths = [
  {
    expense: [
      { name: "Moradia", cents: 186000, color: "#52776a" },
      { name: "Mercado", cents: 92400, color: "#c27e58" },
      { name: "Transporte", cents: 48600, color: "#9d967d" },
      { name: "Lazer", cents: 32700, color: "#7b9e8d" },
    ],
    income: [
      { name: "Salários", cents: 620000, color: "#52776a" },
      { name: "Freelance", cents: 85000, color: "#c27e58" },
      { name: "Outras receitas", cents: 24000, color: "#9d967d" },
    ],
  },
  {
    expense: [
      { name: "Moradia", cents: 186000, color: "#52776a" },
      { name: "Mercado", cents: 108500, color: "#c27e58" },
      { name: "Transporte", cents: 53600, color: "#9d967d" },
      { name: "Lazer", cents: 41800, color: "#7b9e8d" },
    ],
    income: [
      { name: "Salários", cents: 620000, color: "#52776a" },
      { name: "Freelance", cents: 56000, color: "#c27e58" },
      { name: "Outras receitas", cents: 18000, color: "#9d967d" },
    ],
  },
  {
    expense: [
      { name: "Moradia", cents: 186000, color: "#52776a" },
      { name: "Mercado", cents: 116200, color: "#c27e58" },
      { name: "Transporte", cents: 59800, color: "#9d967d" },
      { name: "Lazer", cents: 38400, color: "#7b9e8d" },
    ],
    income: [
      { name: "Salários", cents: 620000, color: "#52776a" },
      { name: "Freelance", cents: 42000, color: "#c27e58" },
      { name: "Outras receitas", cents: 22000, color: "#9d967d" },
    ],
  },
];

const money = (cents: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);

function Reveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (!("IntersectionObserver" in window)) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setVisible(true);
        observer.disconnect();
      },
      { threshold: 0.12, rootMargin: "0px 0px -48px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={
        "transition-[opacity,transform] duration-700 ease-out motion-reduce:translate-y-0 motion-reduce:opacity-100 motion-reduce:transition-none " +
        (visible ? "translate-y-0 opacity-100 " : "translate-y-4 opacity-0 ") +
        className
      }
    >
      {children}
    </div>
  );
}

function ProductPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[440px] animate-rise">
      <div className="absolute -right-4 top-12 hidden items-center gap-2 rounded-2xl border border-white/70 bg-cream px-3 py-2.5 text-xs font-semibold text-brand shadow-lg sm:flex">
        <span className="flex size-7 items-center justify-center rounded-full bg-brand text-cream"><Heart size={14} fill="currentColor" /></span>
        Um plano compartilhado
      </div>
      <div className="absolute -left-4 bottom-12 hidden items-center gap-2 rounded-2xl border border-white/70 bg-cream px-3 py-2.5 text-xs font-semibold text-brand shadow-lg sm:flex">
        <span className="flex size-7 items-center justify-center rounded-full bg-[#e3ebe3] text-brand"><Check size={15} /></span>
        Cada passo, lado a lado
      </div>
      <div className="rounded-[30px] border border-white/80 bg-cream p-2 shadow-[0_28px_80px_rgba(8,28,22,0.3)] sm:rotate-[1deg]">
        <div className="overflow-hidden rounded-[23px] bg-white">
          <div className="flex items-center justify-between bg-brand px-5 py-4 text-cream">
            <div className="flex items-center gap-2.5">
              <Logo size={30} className="text-cream" />
              <div>
                <p className="text-[10px] font-semibold tracking-[0.17em] text-brand-soft">FINANÇAS A DOIS</p>
                <p className="mt-0.5 text-sm font-semibold">Nosso mês</p><p className="mt-0.5 text-[9px] leading-none text-brand-soft">Prévia ilustrativa · valores fictícios</p>
              </div>
            </div>
            <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-full bg-white/10 text-cream">
              <Bell size={17} />
            </span>
          </div>
          <div className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Saldo previsto</p>
                <p className="mt-1 font-serif text-3xl font-semibold tracking-tight text-brand">{money(208400)}</p>
              </div>
              <span className="flex items-center gap-1 rounded-full bg-[#e3ebe3] px-2.5 py-1 text-[11px] font-semibold text-brand"><TrendingUp size={13} /> no mês</span>
            </div>
            <div className="my-5 h-px bg-border" />
            <div className="grid grid-cols-[112px_1fr] items-center gap-4">
              <div className="relative grid aspect-square place-items-center">
                <svg viewBox="0 0 120 120" className="absolute inset-0 h-full w-full -rotate-90" aria-label="Gráfico ilustrativo de despesas por categoria" role="img">
                  <circle cx="60" cy="60" r="46" fill="none" stroke="#eeeae0" strokeWidth="12" />
                  <circle cx="60" cy="60" r="46" fill="none" stroke="#52776a" strokeWidth="12" strokeDasharray="111 289" strokeDashoffset="0" strokeLinecap="round" />
                  <circle cx="60" cy="60" r="46" fill="none" stroke="#c27e58" strokeWidth="12" strokeDasharray="74 289" strokeDashoffset="-119" strokeLinecap="round" />
                  <circle cx="60" cy="60" r="46" fill="none" stroke="#9d967d" strokeWidth="12" strokeDasharray="47 289" strokeDashoffset="-201" strokeLinecap="round" />
                  <circle cx="60" cy="60" r="46" fill="none" stroke="#7b9e8d" strokeWidth="12" strokeDasharray="34 289" strokeDashoffset="-256" strokeLinecap="round" />
                </svg>
                <div className="text-center">
                  <span className="block text-[9px] uppercase tracking-wider text-muted-foreground">despesas</span>
                  <span className="mt-1 block text-[11px] font-bold tabular-nums text-brand">{money(389900)}</span>
                </div>
              </div>
              <div className="space-y-3">
                {[
                  ["Moradia", 186000, "#52776a"],
                  ["Mercado", 108500, "#c27e58"],
                  ["Transporte", 53600, "#9d967d"],
                  ["Lazer", 41800, "#7b9e8d"],
                ].map(([name, cents, color]) => (
                  <div key={String(name)} className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex min-w-0 items-center gap-2 text-muted-foreground"><i aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: String(color) }} /> <span className="truncate">{String(name)}</span></span>
                    <span className="shrink-0 font-semibold tabular-nums text-foreground">{money(Number(cents))}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-5 rounded-2xl bg-[#f4f2eb] p-3.5">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground">Limite de mercado</span>
                <span className="text-muted-foreground">{money(108500)} / {money(140000)}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[#e4e0d5]">
                <div className="h-full w-[77%] rounded-full bg-terracotta" />
              </div>
            </div>
            <div className="mt-3 flex items-center gap-3 rounded-2xl border border-border px-3.5 py-3">
              <span className="flex size-9 items-center justify-center rounded-xl bg-[#e3ebe3] text-brand"><Target size={17} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-foreground">Viagem a dois</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Objetivo compartilhado</p>
              </div>
              <span className="text-xs font-bold text-brand">68%</span>
            </div>
          </div>
          <div className="flex items-center justify-around border-t border-border px-4 py-3 text-[10px] font-medium text-muted-foreground">
            <span className="flex flex-col items-center gap-1 text-brand"><Wallet size={15} />Início</span>
            <span className="flex flex-col items-center gap-1"><ReceiptText size={15} />Movimentos</span>
            <span className="flex flex-col items-center gap-1"><Target size={15} />Objetivos</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function InteractiveDemo() {
  const [type, setType] = useState<DemoType>("expense");
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const touchStart = useRef<number | null>(null);

  const monthLabel = ["Mês passado", "Mês atual", "Próximo mês"][offset + 1] ?? "Mês atual";
  const categories = demoMonths[offset + 1]?.[type] ?? demoMonths[1]![type];
  const total = categories.reduce((sum, category) => sum + category.cents, 0);
  const focused = categories.find((item) => item.name === selected);
  const centerLabel = focused?.name ?? (type === "expense" ? "Despesas" : "Receitas");
  const centerValue = focused?.cents ?? total;
  const circumference = 2 * Math.PI * 45;
  let runningOffset = 0;
  const arcs = categories.map((item) => {
    const length = total ? (item.cents / total) * circumference : 0;
    const arc = { ...item, dash: length + " " + (circumference - length), offset: -runningOffset };
    runningOffset += length;
    return arc;
  });

  function changeOffset(value: number) {
    setOffset(Math.max(-1, Math.min(1, value)));
    setSelected(null);
  }

  return (
    <div
      className="rounded-[28px] border border-border/80 bg-card p-5 shadow-[0_18px_60px_rgba(31,59,49,0.1)] sm:p-7"
      onTouchStart={(event) => { touchStart.current = event.changedTouches[0]?.clientX ?? null; }}
      onTouchEnd={(event) => {
        const start = touchStart.current;
        const end = event.changedTouches[0]?.clientX;
        touchStart.current = null;
        if (start == null || end == null || Math.abs(end - start) < 48) return;
        changeOffset(offset + (end < start ? 1 : -1));
      }}
      onTouchCancel={() => { touchStart.current = null; }}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand">Explore a demonstração</p>
          <p className="mt-1 text-sm text-muted-foreground">Toque nas categorias e navegue pelos meses.</p>
        </div>
        <span className="rounded-full bg-[#f4f2eb] px-3 py-1.5 text-[11px] font-semibold text-muted-foreground">Demonstração · valores ilustrativos</span>
      </div>
      <div className="flex items-center justify-between rounded-2xl bg-[#f4f2eb] p-1.5">
        <button type="button" onClick={() => setType("expense")} role="tab" aria-selected={type === "expense"} className={"min-h-11 flex-1 rounded-xl px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand " + (type === "expense" ? "bg-brand text-cream shadow-sm" : "text-muted-foreground hover:text-brand")}>Despesas</button>
        <button type="button" onClick={() => setType("income")} role="tab" aria-selected={type === "income"} className={"min-h-11 flex-1 rounded-xl px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand " + (type === "income" ? "bg-brand text-cream shadow-sm" : "text-muted-foreground hover:text-brand")}>Receitas</button>
      </div>
      <div className="mt-5 flex items-center justify-between">
        <button type="button" aria-label="Ver mês passado" onClick={() => changeOffset(offset - 1)} disabled={offset <= -1} className="flex size-11 items-center justify-center rounded-full text-brand transition-colors hover:bg-brand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-30"><ChevronLeft size={20} /></button>
        <div aria-live="polite" aria-atomic="true" className="text-center">
          <p className="font-semibold text-foreground">{monthLabel}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">Resumo do casal</p>
        </div>
        <button type="button" aria-label="Ver próximo mês" onClick={() => changeOffset(offset + 1)} disabled={offset >= 1} className="flex size-11 items-center justify-center rounded-full text-brand transition-colors hover:bg-brand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-30"><ChevronRight size={20} /></button>
      </div>
      <div className="mt-4 grid gap-5 sm:grid-cols-[minmax(170px,0.8fr)_1.2fr] sm:items-center">
        <div className="relative mx-auto aspect-square w-full max-w-[240px]">
          <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" role="img" aria-label={"Gráfico de demonstração, " + centerLabel + ": " + money(centerValue)}>
            <circle cx="60" cy="60" r="45" fill="none" stroke="#e8e5dc" strokeWidth="13" />
            {arcs.map((arc) => (
              <circle key={arc.name} cx="60" cy="60" r="45" fill="none" stroke={arc.color} strokeWidth="13" strokeDasharray={arc.dash} strokeDashoffset={arc.offset} strokeLinecap="round" opacity={selected && selected !== arc.name ? 0.24 : 1} className="transition-[stroke-dasharray,stroke-dashoffset,opacity] duration-500 motion-reduce:transition-none" />
            ))}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-8 text-center" aria-live="polite" aria-atomic="true">
            <span className="text-xs text-muted-foreground">{centerLabel}</span>
            <strong className="mt-1 font-serif text-2xl tabular-nums text-brand">{money(centerValue)}</strong>
            {focused && <span className="mt-1 text-[11px] text-muted-foreground">{Math.round(focused.cents / total * 100)}% do total</span>}
          </div>
        </div>
        <ul className="space-y-2" aria-label="Categorias da demonstração">
          {categories.map((category) => {
            const active = selected === category.name;
            return (
              <li key={category.name}>
                <button type="button" aria-pressed={active} onClick={() => setSelected(active ? null : category.name)} className={"flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-3 text-left transition-colors hover:bg-[#f4f2eb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand " + (active ? "bg-[#f4f2eb]" : "bg-transparent")}>
                  <span className="flex min-w-0 items-center gap-3"><i aria-hidden="true" className="size-3 shrink-0 rounded-full" style={{ backgroundColor: category.color }} /><span className="truncate text-sm font-medium text-foreground">{category.name}</span></span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">{money(category.cents)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="mt-4 text-center text-[11px] text-muted-foreground">Arraste para os lados no celular ou use as setas para trocar o período.</p>
    </div>
  );
}

function LandingPage() {
  return (
    <div className="min-h-screen overflow-x-clip bg-cream text-foreground">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-xl focus:bg-card focus:px-4 focus:py-3 focus:text-brand focus:shadow-lg">Pular para o conteúdo</a>
      <header className="sticky top-0 z-40 border-b border-brand/10 bg-cream/95 backdrop-blur-md">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <a href="#topo" className="flex items-center gap-2.5 rounded-lg text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand" aria-label="Duvora — início">
            <Logo size={43} className="text-brand" />
            <span className="font-serif text-2xl font-semibold tracking-tight">Duvora</span>
          </a>
          <nav aria-label="Navegação principal" className="hidden items-center gap-7 text-sm font-medium text-muted-foreground md:flex">
            <a href="#como-funciona" className="transition-colors hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Como funciona</a>
            <a href="#recursos" className="transition-colors hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Recursos</a>
            <a href="#aura" className="transition-colors hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Aura</a>
            <a href="#duvidas" className="transition-colors hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Dúvidas</a>
          </nav>
          <div className="flex items-center gap-3">
            <Link to="/auth" className="hidden rounded-lg px-3 py-2 text-sm font-semibold text-brand transition-colors hover:bg-brand/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:inline-flex">Entrar</Link>
            <Link to="/auth" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-brand px-4 text-sm font-semibold text-cream shadow-sm transition-[transform,background-color] duration-150 hover:bg-brand/90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2">Começar <ArrowRight size={16} /></Link>
          </div>
        </div>
      </header>

      <main id="conteudo">
        <section id="topo" className="relative isolate overflow-hidden bg-brand text-cream">
          <div aria-hidden="true" className="pointer-events-none absolute -right-44 -top-36 -z-10 size-[520px] rounded-full border border-white/10 sm:size-[680px]" />
          <div aria-hidden="true" className="pointer-events-none absolute -right-28 -top-20 -z-10 size-[390px] rounded-full border border-white/10 sm:size-[520px]" />
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-20 pt-14 sm:px-8 sm:pb-24 sm:pt-20 lg:grid-cols-[1fr_0.95fr] lg:gap-16 lg:py-20">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3.5 py-2 text-xs font-semibold tracking-wide text-brand-soft"><Heart size={14} /> FINANÇAS A DOIS</span>
              <h1 className="mt-6 max-w-[680px] font-serif text-[clamp(2.8rem,7vw,5.2rem)] font-medium leading-[1.02] tracking-[-0.045em] text-balance">O dinheiro fica mais leve quando o plano é de vocês.</h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-brand-soft sm:text-lg">Juntem receitas, despesas, contas e objetivos em um só lugar. Acompanhem o que está por vir e contem com a Aura para transformar sinais importantes em conversas guiadas, sempre com respeito à privacidade de cada um.</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link to="/auth" className="inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-brand-mint px-6 text-sm font-bold text-brand shadow-lg transition-[box-shadow] duration-150 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cream focus-visible:ring-offset-2 focus-visible:ring-offset-brand">Começar a organizar juntos <ArrowRight size={17} /></Link>
                <a href="#demonstracao" className="inline-flex min-h-14 items-center justify-center gap-2 rounded-full border border-white/25 px-6 text-sm font-semibold text-cream transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cream">Ver como funciona <ChevronDown size={16} /></a>
              </div>
              <p className="mt-5 flex items-center gap-2 text-xs text-brand-soft"><ShieldCheck size={15} /> Dados financeiros compartilhados com controle de acesso e reflexões individuais protegidas.</p>
            </div>
            <ProductPreview />
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-20">
          <Reveal>
            <div className="mx-auto max-w-3xl text-center">
              <p className="text-xs font-bold tracking-[0.18em] text-brand">MENOS ADIVINHAÇÃO, MAIS CONVERSA</p>
              <h2 className="mt-4 font-serif text-3xl leading-tight text-brand text-balance sm:text-5xl">Do “quanto ainda temos?” a um plano que os dois conseguem ver.</h2>
              <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">Quando receitas, despesas e prioridades ficam visíveis para os dois, conversar sobre o dinheiro pode ficar mais simples.</p>
            </div>
          </Reveal>
          <div id="demonstracao" className="scroll-mt-24 mx-auto mt-10 max-w-4xl sm:mt-14">
            <Reveal><InteractiveDemo /></Reveal>
          </div>
        </section>

        <section id="recursos" className="scroll-mt-20 bg-[#f4f2eb] py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <Reveal>
              <div className="max-w-2xl">
                <p className="text-xs font-bold tracking-[0.18em] text-brand">FINANÇAS, ALINHAMENTO E DIÁLOGO</p>
                <h2 className="mt-4 font-serif text-3xl leading-tight text-brand text-balance sm:text-5xl">Mais do que organizar números: construir acordos.</h2>
                <p className="mt-5 max-w-xl leading-relaxed text-muted-foreground">Do controle do dia a dia ao alinhamento de expectativas, o Duvora reúne ferramentas para cuidar da vida financeira e da parceria.</p>
              </div>
            </Reveal>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { icon: Wallet, title: "Visão compartilhada", body: "Acompanhem o saldo do mês, receitas e despesas no mesmo ambiente.", tone: "bg-[#e1e9e1]" },
                { icon: ReceiptText, title: "Movimentações", body: "Registrem e consultem lançamentos, parcelas e recorrências do casal.", tone: "bg-[#f2e4d9]" },
                { icon: TrendingUp, title: "Previsão do mês", body: "Visualizem lançamentos previstos e recorrentes para planejar o período.", tone: "bg-[#e5e7dc]" },
                { icon: PiggyBank, title: "Limites por categoria", body: "Definam limites mensais e acompanhem o andamento de cada categoria.", tone: "bg-[#eee7d6]" },
                { icon: Target, title: "Objetivos compartilhados", body: "Criem objetivos, acompanhem contribuições e visualizem o progresso.", tone: "bg-[#e1e9e1]" },
                { icon: Bell, title: "Notificações do casal", body: "Acompanhem avisos e atividades importantes em uma central organizada.", tone: "bg-[#f2e4d9]" },
                { icon: Sparkles, title: "Aura, assistente do casal", body: "Recebam percepções contextuais sobre finanças e alinhamento, com sugestões neutras para os próximos passos.", tone: "bg-[#e1e9e1]" },
                { icon: Heart, title: "Alinhamento do casal", body: "Respondam a um questionário individual e comparem prioridades somente quando ambos concluírem e autorizarem o compartilhamento.", tone: "bg-[#f2e4d9]" },
                { icon: ShieldCheck, title: "Privacidade por participante", body: "Reflexões individuais permanecem privadas. A comparação respeita as permissões e o consentimento de cada pessoa.", tone: "bg-[#e5e7dc]" },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Reveal key={item.title} className="h-full">
                    <article className="h-full rounded-3xl border border-brand/[0.08] bg-card p-6 transition-[box-shadow] duration-200 hover:shadow-(--shadow-float) motion-reduce:transform-none motion-reduce:transition-none">
                      <span className={"flex size-12 items-center justify-center rounded-2xl text-brand " + item.tone}><Icon size={22} strokeWidth={1.8} /></span>
                      <h3 className="mt-5 font-serif text-xl font-semibold text-brand">{item.title}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                    </article>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>

        <section id="aura" className="scroll-mt-20 overflow-hidden bg-brand py-16 text-cream sm:py-24">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
            <Reveal>
              <div>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3.5 py-2 text-xs font-semibold tracking-wide text-brand-soft"><Sparkles size={14} /> CONHEÇA A AURA</span>
                <h2 className="mt-5 font-serif text-3xl leading-tight text-balance sm:text-5xl">Porque cuidar do dinheiro também é cuidar da relação.</h2>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-brand-soft">A Aura observa sinais importantes na rotina financeira e no alinhamento compartilhado. Em vez de apontar culpados, ela sugere caminhos para que vocês conversem com mais calma e construam decisões em conjunto.</p>
                <p className="mt-4 max-w-xl text-sm leading-relaxed text-brand-soft">A experiência inicial funciona com regras e informações disponíveis no Duvora. A Aura não diagnostica, não toma partido e não substitui acompanhamento profissional.</p>
                <Link to="/auth" className="mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-brand-mint px-5 text-sm font-bold text-brand transition-colors hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cream">Conhecer o Duvora <ArrowRight size={16} /></Link>
              </div>
            </Reveal>
            <Reveal>
              <div className="rounded-[28px] border border-white/15 bg-white/[0.06] p-4 shadow-2xl sm:p-6">
                <div className="flex items-center gap-3 border-b border-white/10 pb-4">
                  <span className="flex size-11 items-center justify-center rounded-2xl bg-brand-mint text-brand"><Sparkles size={21} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold tracking-[0.15em] text-brand-soft">AURA · UM OLHAR PARA O CASAL</p>
                    <p className="mt-1 font-semibold text-cream">Uma conversa pode começar assim</p>
                  </div>
                  <span className="rounded-full bg-brand-mint/15 px-2.5 py-1 text-[10px] font-bold text-brand-mint">EXEMPLO</span>
                </div>
                <div className="mt-5 rounded-2xl bg-cream p-4 text-brand sm:p-5">
                  <p className="text-[10px] font-bold tracking-[0.14em] text-brand/65">PERCEPÇÃO FINANCEIRA</p>
                  <h3 className="mt-2 font-serif text-xl font-semibold">As despesas pagas superaram as receitas neste mês.</h3>
                  <p className="mt-2 text-sm leading-relaxed text-brand/75">Talvez seja um bom momento para olhar o orçamento juntos e entender quais ajustes fazem sentido para os dois.</p>
                  <div className="mt-4 flex items-center gap-2 rounded-xl bg-[#e3ebe3] p-3 text-sm font-semibold text-brand"><MessageCircleHeart size={18} /> Conversar sobre isso</div>
                </div>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {[
                    ["01", "Acolhimento", "Sem julgamentos ou culpados."],
                    ["02", "Percepção individual", "Cada um expressa como se sente."],
                    ["03", "Escuta mútua", "Conheçam a perspectiva um do outro."],
                    ["04", "Construção conjunta", "Encontrem possibilidades em comum."],
                    ["05", "Combinado do casal", "Registrem uma pequena ação."],
                    ["06", "Continuidade", "Pausar, retomar e acompanhar."],
                  ].map(([number, title, description]) => (
                    <div key={number} className="flex gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                      <span className="font-serif text-xl text-brand-mint/70">{number}</span>
                      <div>
                        <p className="text-sm font-semibold text-cream">{title}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-brand-soft">{description}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="mt-4 text-center text-[11px] text-brand-soft">Exemplo ilustrativo. A Aura não compartilha respostas individuais sem autorização.</p>
              </div>
            </Reveal>
          </div>
        </section>
        <section id="como-funciona" className="scroll-mt-20 mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24">
          <Reveal>
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-bold tracking-[0.18em] text-brand">DO PRIMEIRO ACESSO À ROTINA A DOIS</p>
              <h2 className="mt-4 font-serif text-3xl leading-tight text-brand text-balance sm:text-5xl">Organizem. Alinhem. Evoluam juntos.</h2>
            </div>
          </Reveal>
          <div className="mx-auto mt-10 grid max-w-6xl gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { number: "01", icon: Users, title: "Entrem no Duvora", body: "Acessem com Google ou e-mail e senha para abrir o espaço financeiro de vocês." },
              { number: "02", icon: Heart, title: "Conectem o casal", body: "Compartilhem um convite para que os dois acompanhem o mesmo ambiente." },
              { number: "03", icon: Wallet, title: "Organizem o mês", body: "Registrem receitas e despesas, acompanhem previsões, limites, contas e objetivos." },
              { number: "04", icon: Sparkles, title: "Conversem com a Aura", body: "Quando surgir um ponto importante, explorem uma reflexão individual ou iniciem um diálogo guiado a dois." },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <Reveal key={step.number}>
                  <article className="relative h-full rounded-3xl border border-border bg-card p-6 sm:p-7">
                    <div className="flex items-center justify-between">
                      <span className="font-serif text-4xl text-brand/20">{step.number}</span>
                      <span className="flex size-11 items-center justify-center rounded-2xl bg-[#e1e9e1] text-brand"><Icon size={20} /></span>
                    </div>
                    <h3 className="mt-5 font-serif text-xl font-semibold text-brand">{step.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
                  </article>
                </Reveal>
              );
            })}
          </div>
        </section>

        <section id="duvidas" className="scroll-mt-20 bg-brand py-16 text-cream sm:py-24">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 sm:px-8 lg:grid-cols-[0.85fr_1.15fr]">
            <Reveal>
              <div>
                <p className="text-xs font-bold tracking-[0.18em] text-brand-soft">DÚVIDAS FREQUENTES</p>
                <h2 className="mt-4 font-serif text-3xl leading-tight text-balance sm:text-5xl">Comecem com tranquilidade.</h2>
                <p className="mt-5 max-w-md text-sm leading-relaxed text-brand-soft">Veja como o Duvora organiza a rotina financeira compartilhada.</p>
                <Link to="/auth" className="mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-brand-mint px-5 text-sm font-bold text-brand transition-colors duration-150 hover:bg-brand/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cream">Conhecer o Duvora <ArrowRight size={16} /></Link>
              </div>
            </Reveal>
            <div className="space-y-3">
              {[
                { question: "O Duvora é feito para duas pessoas?", answer: "Sim. O app permite conectar um parceiro por convite para compartilhar o mesmo ambiente financeiro." },
                { question: "Preciso conectar meu parceiro antes de começar?", answer: "Não. Você pode entrar primeiro e enviar o convite depois pela área de conexão do casal." },
                { question: "O que a Aura faz?", answer: "A Aura apresenta percepções iniciais com base em informações financeiras e no alinhamento compartilhado. Quando apropriado, pode propor uma conversa guiada para ajudar o casal a se escutar e construir combinados." },
                { question: "A Aura compartilha minhas respostas privadas?", answer: "Não. Reflexões individuais permanecem privadas. A comparação do alinhamento depende da conclusão e da autorização de ambos. Em conversas guiadas, as respostas só são compartilhadas depois que os participantes concluem o processo." },
                { question: "A Aura substitui terapia ou aconselhamento financeiro?", answer: "Não. Ela é uma ferramenta de apoio à reflexão e à organização do casal, não realiza diagnósticos nem substitui profissionais." },
                { question: "O que aparece na demonstração?", answer: "A demonstração usa valores ilustrativos para mostrar como alternar receitas, despesas e períodos. Ela não representa dados de uma conta real." },
                { question: "Como faço para entrar?", answer: "Use o botão “Entrar” ou “Começar” e continue com Google ou seu e-mail e senha." },
              ].map((faq) => (
                <details key={faq.question} className="group rounded-2xl border border-white/15 bg-white/[0.06] open:bg-white/[0.09]">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-semibold text-cream marker:content-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cream">
                    <span>{faq.question}</span>
                    <ChevronDown size={17} className="shrink-0 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
                  </summary>
                  <p className="px-5 pb-5 text-sm leading-relaxed text-brand-soft">{faq.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="px-5 py-16 sm:px-8 sm:py-24">
          <Reveal>
            <div className="mx-auto max-w-5xl overflow-hidden rounded-[32px] bg-[#e3ebe3] px-6 py-10 text-center sm:px-12 sm:py-14">
              <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-brand text-brand-mint"><Sparkles size={22} /></span>
              <h2 className="mx-auto mt-5 max-w-3xl font-serif text-3xl leading-tight text-brand text-balance sm:text-5xl">Um caminho em comum se constrói com clareza e conversa.</h2>
              <p className="mx-auto mt-4 max-w-xl leading-relaxed text-muted-foreground">Organizem a rotina, alinhem expectativas e transformem pequenas decisões em planos compartilhados.</p>
              <Link to="/auth" className="mt-7 inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-cream shadow-sm transition-[box-shadow] duration-150 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2">Começar a organizar juntos <ArrowRight size={17} /></Link>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="border-t border-brand/10 bg-cream">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-5 py-7 text-center sm:flex-row sm:px-8 sm:text-left">
          <a href="#topo" className="flex items-center gap-2 text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand" aria-label="Voltar ao início do Duvora">
            <Logo size={32} className="text-brand" /><span className="font-serif text-lg font-semibold">Duvora</span>
          </a>
          <p className="text-xs text-muted-foreground">Duas vidas. Um caminho em comum. · Finanças a dois com mais diálogo.</p>
          <a href="#topo" className="text-xs font-semibold text-brand transition-colors hover:text-brand/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Voltar ao topo ↑</a>
        </div>
      </footer>
    </div>
  );
}
