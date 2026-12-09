import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, CircleDollarSign, ShieldCheck, Target, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { Logo } from "@/components/app/Logo";
import { supabase } from "@/integrations/supabase/client";
import { savePendingInvite, takePendingInvite, WELCOMED_KEY } from "@/lib/pending-invite";

export const Route = createFileRoute("/convite/$code")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Um convite para vocês — Duvora" },
      { name: "description", content: "Duas vidas. Um caminho em comum. Conheça o ambiente financeiro compartilhado da Duvora." },
      { property: "og:title", content: "Um convite para vocês — Duvora" },
      { property: "og:description", content: "Duas vidas. Um caminho em comum. Conheça o ambiente financeiro compartilhado da Duvora." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Invite,
});

const VALUE_CARDS = [
  {
    title: "Movimentações",
    short: "Receitas e despesas no mesmo lugar.",
    description: "Registrem e acompanhem juntos o que entra e sai, com categorias e contexto para cada decisão.",
    Icon: CircleDollarSign,
  },
  {
    title: "Objetivos",
    short: "Planos compartilhados, passo a passo.",
    description: "Transformem uma vontade em meta, acompanhem o progresso e combinem quanto guardar.",
    Icon: Target,
  },
  {
    title: "Relatórios e projeção",
    short: "Mais clareza sobre os próximos passos.",
    description: "Entendam os resultados do período e vejam como lançamentos futuros podem influenciar o saldo.",
    Icon: TrendingUp,
  },
];

function ScrollReveal({ children, className = "", delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setReduceMotion(true);
      setRevealed(true);
      return;
    }
    if (!("IntersectionObserver" in window)) {
      setRevealed(true);
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setRevealed(true);
        observer.disconnect();
      }
    }, { threshold: 0.14, rootMargin: "0px 0px -36px 0px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={className + (revealed && !reduceMotion ? " animate-rise" : "")}
      style={delay && !reduceMotion ? { animationDelay: delay + "ms" } : undefined}
    >
      {children}
    </div>
  );
}

function Invite() {
  const { code } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const session = useQuery({
    queryKey: ["session-user"],
    queryFn: async () => (await supabase.auth.getUser()).data.user ?? null,
  });
  const inv = useQuery({
    queryKey: ["invite", code],
    enabled: !!session.data,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_invitation", { _code: code });
      if (error) throw error;
      return data?.[0] ?? null;
    },
  });

  const loading = session.isLoading || (!!session.data && inv.isLoading);
  const inviterName = inv.data?.valid ? inv.data.inviter_name?.trim() : undefined;
  const invalid = !!session.data && !inv.isLoading && (!inv.data?.valid || inv.isError);

  const login = () => {
    savePendingInvite(code);
    navigate({ to: "/auth" });
  };

  const accept = async () => {
    if (!inv.data?.valid || busy) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc("accept_invitation", { _code: code });
      if (error) {
        toast.error(error.message);
        return;
      }
      await qc.invalidateQueries();
      setAccepted(true);
    } catch {
      toast.error("Não foi possível confirmar o convite. Tente novamente.");
    } finally {
      setBusy(false);
    }
  };

  const enterDuvora = () => {
    void navigate({ to: "/inicio", replace: true });
  };

  const exploreAlone = () => {
    takePendingInvite();
    localStorage.setItem(WELCOMED_KEY, "1");
    if (session.data) {
      void navigate({ to: "/inicio" });
      return;
    }
    void navigate({ to: "/auth" });
  };

  useEffect(() => {
    if (!accepted) return;
    const timer = window.setTimeout(() => {
      void navigate({ to: "/inicio", replace: true });
    }, 2300);
    return () => window.clearTimeout(timer);
  }, [accepted, navigate]);

  if (accepted) {
    return (
      <main className="flex min-h-svh items-center justify-center overflow-hidden bg-cream px-5 py-10">
        <section aria-live="polite" className="mx-auto flex w-full max-w-[560px] flex-col items-center text-center">
          <div className="relative mb-7 flex size-36 items-center justify-center">
            <span aria-hidden="true" className="absolute inset-0 rounded-full border border-brand/15 animate-pop" />
            <span aria-hidden="true" className="absolute inset-4 rounded-full border border-brand/20 animate-pop [animation-delay:80ms]" />
            <Logo size={86} className="text-brand animate-pop [animation-delay:140ms]" />
          </div>
          <p className="animate-rise text-[11px] font-bold tracking-[3px] text-brand">CONEXÃO CRIADA</p>
          <h1 className="mt-3 animate-rise font-serif text-4xl leading-tight text-foreground [animation-delay:80ms] sm:text-5xl">
            Vocês deram um passo em comum.
          </h1>
          <p className="mt-4 max-w-[390px] animate-rise text-base leading-relaxed text-muted-foreground [animation-delay:140ms]">
            A partir de agora, vocês podem organizar as finanças compartilhadas com mais clareza e no ritmo de vocês.
          </p>
          <div className="mt-8 grid w-full gap-2 text-left sm:grid-cols-3">
            {VALUE_CARDS.map(({ title, short, Icon }, index) => (
              <div key={title} className="animate-rise rounded-2xl border border-track bg-card p-3 shadow-(--shadow-soft)" style={{ animationDelay: (180 + index * 70) + "ms" }}>
                <Icon aria-hidden="true" className="size-4 text-brand" />
                <p className="mt-2 text-xs font-bold text-foreground">{title}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{short}</p>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={enterDuvora}
            className="mt-8 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand px-5 text-sm font-bold text-primary-foreground transition-transform duration-150 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40 sm:w-auto sm:min-w-64"
          >
            Entrar no Duvora <ArrowRight aria-hidden="true" className="size-4" />
          </button>
          <p className="mt-3 text-xs text-muted-foreground">Abrindo a tela inicial em instantes.</p>
        </section>
      </main>
    );
  }

  if (invalid) {
    return (
      <main className="min-h-svh bg-cream">
        <header className="flex flex-col items-center rounded-b-[32px] bg-brand px-6 pb-14 pt-10 text-center">
          <Logo size={54} className="text-cream animate-pop" />
          <span className="mt-3 animate-rise text-[11px] font-bold tracking-[3px] text-brand-soft">DUVORA A DOIS</span>
        </header>
        <section className="mx-auto -mt-8 flex w-[calc(100%-2.5rem)] max-w-[520px] flex-col items-center rounded-3xl bg-card px-6 py-8 text-center shadow-(--shadow-float) animate-rise">
          <span className="flex size-12 items-center justify-center rounded-full bg-expense-bg text-expense-fg">!</span>
          <h1 className="mt-4 font-serif text-2xl text-foreground">Este convite não está disponível</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{inv.data?.reason ?? "Peça um novo convite à pessoa que compartilhou o link com você."}</p>
          <Link to="/inicio" className="mt-6 flex min-h-12 w-full items-center justify-center rounded-2xl bg-brand px-5 text-sm font-bold text-primary-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40">
            Ir para o início
          </Link>
        </section>
      </main>
    );
  }

  const continueInvite = () => {
    if (session.data) void accept();
    else login();
  };

  return (
    <main className="min-h-svh overflow-hidden bg-cream text-foreground">
      <section className="relative isolate overflow-hidden bg-brand text-primary-foreground">
        <span aria-hidden="true" className="pointer-events-none absolute -right-28 -top-32 size-[420px] rounded-full border border-brand-soft/10" />
        <span aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 size-[290px] rounded-full border border-brand-soft/10" />
        <header className="relative z-10 mx-auto flex max-w-[1160px] items-center justify-between px-5 py-5 lg:px-10">
          <div className="flex items-center gap-3">
            <Logo size={42} className="text-cream animate-pop" />
            <span className="font-serif text-xl tracking-wide text-cream">Duvora</span>
          </div>
          <span className="rounded-full border border-brand-soft/25 px-3 py-2 text-[10px] font-bold tracking-[1.5px] text-brand-soft sm:text-[11px]">
            CONVITE PARA CONECTAR
          </span>
        </header>

        <div className="relative z-10 mx-auto grid max-w-[1160px] gap-10 px-5 pb-14 pt-7 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-16 lg:px-10 lg:pb-24 lg:pt-10">
          <div className="animate-rise">
            <p className="text-[11px] font-bold tracking-[2.5px] text-brand-mint">FINANÇAS A DOIS, COM MAIS CLAREZA</p>
            <h1 className="mt-5 max-w-[680px] font-serif text-[42px] leading-[1.08] text-cream sm:text-6xl lg:text-7xl">
              Um espaço comum para cuidar do que vocês estão construindo.
            </h1>
            <p className="mt-5 max-w-[580px] text-base leading-relaxed text-brand-soft sm:text-lg">
              {inviterName ? (
                <><strong className="font-semibold text-cream">{inviterName}</strong> convidou você para construir uma visão financeira compartilhada e decidir os próximos passos em conjunto.</>
              ) : (
                "A pessoa que enviou este convite quer construir uma visão financeira compartilhada e decidir os próximos passos em conjunto."
              )}
            </p>
            <p className="mt-4 max-w-[580px] rounded-2xl border border-brand-soft/20 bg-primary-foreground/[0.06] p-4 text-sm leading-relaxed text-cream">
              Ao aceitar, você se conecta ao mesmo ambiente financeiro. As informações financeiras registradas nele ficam disponíveis para ambos. Você pode escolher não aceitar.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={continueInvite}
                disabled={loading || busy}
                aria-busy={loading || busy}
                className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-cream px-6 text-sm font-bold text-brand shadow-(--shadow-soft) transition-transform duration-150 active:scale-[0.98] disabled:cursor-wait disabled:opacity-65 motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-mint"
              >
                {busy ? "Conectando vocês..." : loading ? "Preparando o convite..." : session.data ? "Aceitar convite e entrar" : "Entrar para revisar convite"}
                {!busy && !loading && <ArrowRight aria-hidden="true" className="size-4" />}
              </button>
              <button
                type="button"
                onClick={exploreAlone}
                disabled={loading || busy}
                className="flex min-h-12 items-center justify-center rounded-2xl border border-brand-soft/25 px-5 text-sm font-semibold text-cream transition-colors hover:bg-primary-foreground/[0.06] disabled:cursor-wait disabled:opacity-60 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-mint"
              >
                Experimentar sozinho primeiro
              </button>
              <a href="#como-funciona" className="flex min-h-12 items-center justify-center px-4 text-sm font-semibold text-brand-soft underline-offset-4 hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-mint">
                Entender como funciona
              </a>
            </div>
            <p className="mt-3 max-w-[580px] text-xs leading-relaxed text-brand-soft">
              O convite continua pendente enquanto estiver válido. Você pode voltar a este link para aceitar depois. Se aceitar, os lançamentos e limites criados no espaço individual serão transferidos para o ambiente compartilhado e ficarão visíveis para ambos.
            </p>
          </div>

          <aside className="animate-rise rounded-[28px] border border-primary-foreground/10 bg-primary-foreground/[0.06] p-5 shadow-(--shadow-float) backdrop-blur-sm [animation-delay:120ms] sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-bold tracking-[2px] text-brand-mint">O QUE VOCÊS GANHAM</p>
                <h2 className="mt-2 font-serif text-2xl leading-tight text-cream sm:text-3xl">Uma visão. Dois caminhos. Planos em comum.</h2>
              </div>
              <div className="hidden size-14 shrink-0 items-center justify-center rounded-2xl bg-cream/10 sm:flex">
                <Logo size={35} className="text-cream" />
              </div>
            </div>
            <div className="mt-6 flex flex-col divide-y divide-primary-foreground/10">
              {VALUE_CARDS.map(({ title, short, Icon }, index) => (
                <div key={title} className="flex items-center gap-4 py-4 animate-rise" style={{ animationDelay: (150 + index * 70) + "ms" }}>
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-cream/10 text-brand-mint">
                    <Icon aria-hidden="true" className="size-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-cream">{title}</span>
                    <span className="mt-1 block text-xs leading-relaxed text-brand-soft">{short}</span>
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex items-start gap-3 rounded-2xl bg-primary-foreground/[0.07] p-4">
              <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-mint" />
              <p className="text-xs leading-relaxed text-brand-soft">Ao se conectarem, vocês dois poderão ver as informações financeiras registradas nesse ambiente.</p>
            </div>
          </aside>
        </div>
      </section>

      <section id="como-funciona" className="mx-auto max-w-[1160px] px-5 py-14 lg:px-10 lg:py-20">
        <ScrollReveal className="max-w-[680px]">
          <p className="text-[11px] font-bold tracking-[2.5px] text-brand">NA PRÁTICA</p>
          <h2 className="mt-3 font-serif text-3xl leading-tight text-foreground sm:text-4xl">Mais clareza no dia a dia. Mais intenção nos planos.</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
            O Duvora ajuda vocês a ver a mesma realidade financeira e a combinar o próximo passo com mais tranquilidade.
          </p>
        </ScrollReveal>
        <div className="mt-7 grid gap-3 md:grid-cols-3">
          {VALUE_CARDS.map(({ title, description, Icon }, index) => (
            <ScrollReveal key={title} delay={index * 70} className="h-full">
              <article className="h-full rounded-3xl border border-track bg-card p-5 shadow-(--shadow-soft)">
                <div className="flex size-11 items-center justify-center rounded-2xl bg-income-bg text-income-fg">
                  <Icon aria-hidden="true" className="size-5" />
                </div>
                <h3 className="mt-5 font-serif text-xl text-foreground">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
              </article>
            </ScrollReveal>
          ))}
        </div>
        <ScrollReveal className="mt-5">
          <div className="flex flex-col gap-4 rounded-3xl bg-card p-5 shadow-(--shadow-soft) sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="flex items-start gap-3">
              <ShieldCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-brand" />
              <div>
                <p className="text-sm font-bold text-foreground">Vocês decidem se querem dar esse passo.</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Ao aceitar, movimentações, objetivos e relatórios desse ambiente serão compartilhados com ambos.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={continueInvite}
              disabled={loading || busy}
              className="flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-brand px-5 text-sm font-bold text-primary-foreground transition-transform duration-150 active:scale-[0.98] disabled:cursor-wait disabled:opacity-65 motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40"
            >
              {busy ? "Conectando..." : loading ? "Preparando..." : session.data ? "Aceitar o convite" : "Quero começar a dois"}
              {!busy && !loading && <ArrowRight aria-hidden="true" className="size-4" />}
            </button>
          </div>
        </ScrollReveal>
      </section>
    </main>
  );
}
