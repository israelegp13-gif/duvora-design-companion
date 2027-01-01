import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { authArteTopo } from "@/assets/auth-arte-topo";
import { useEffect, useRef, useState } from "react";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { useDevice } from "@/hooks/use-device";
import { loadCouple } from "@/lib/data";
import { AuthDesktop } from "@/components/app/AuthDesktop";
import { GoogleButton } from "@/components/app/GoogleButton";
import { AuthEmailForm } from "@/components/app/AuthEmailForm";
import { Intro, INTRO_KEY } from "@/components/app/Intro";
import { Logo } from "@/components/app/Logo";
import { takePendingInvite, WELCOMED_KEY } from "@/lib/pending-invite";
import { lastAuthMethod, rememberAuthMethod } from "@/lib/last-auth";

const HOME_SPLASH_DURATION_MS = 0;

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Entrar — Duvora" },
      { name: "description", content: "Duas vidas. Um caminho em comum. Organize as finanças do casal com mais clareza." }, { property: "og:title", content: "Entrar — Duvora" }, { property: "og:description", content: "Duas vidas. Um caminho em comum. Organize as finanças do casal com mais clareza." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { isDesktop } = useDevice();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [intro, setIntro] = useState(() => !localStorage.getItem(INTRO_KEY));
  const initialSearch = new URLSearchParams(window.location.search);
  const initialHash = new URLSearchParams(window.location.hash.slice(1));
  const [recovery, setRecovery] = useState(() => initialSearch.get("mode") === "recovery" || initialSearch.get("type") === "recovery" || initialHash.get("type") === "recovery");
  const recoveryRef = useRef(recovery);
  // Supabase may return recovery through an implicit hash or a PKCE ?code= callback.
  // Only accept a PKCE code when the redirect explicitly requested recovery mode.
  const recoveryLinkRef = useRef(
    initialSearch.get("type") === "recovery" ||
    initialHash.get("type") === "recovery" ||
    (initialSearch.get("mode") === "recovery" && initialSearch.has("code")),
  );
  const [recoverySession, setRecoverySession] = useState(false);
  const finishRecovery = () => {
    recoveryRef.current = false;
    setRecovery(false);
    setRecoverySession(false);
    window.history.replaceState(window.history.state, "", window.location.pathname);
  };

  useEffect(() => {
    let active = true;
    let requestId = 0;
    let splashStartedAt: number | null = null;

    const route = async () => {
      const currentRequest = ++requestId;
      setCheckingSession(true);

      try {
        const { data } = await supabase.auth.getSession();
        if (!active || currentRequest !== requestId) return;
        if (recoveryRef.current) {
          setRecoverySession(recoveryLinkRef.current && !!data.session?.user);
          setCheckingSession(false);
          return;
        }
        if (!data.session?.user) {
          setCheckingSession(false);
          return;
        }
        const sessionStartedAt = (splashStartedAt ??= Date.now());

        const invite = takePendingInvite();
        if (invite) {
          void navigate({ to: "/convite/$code", params: { code: invite }, replace: true });
          return;
        }

        try {
          const c = await loadCouple();
          if (!active || currentRequest !== requestId) return;
          if (!c.partner && !localStorage.getItem(WELCOMED_KEY)) {
            void navigate({ to: "/boas-vindas", replace: true });
            return;
          }
        } catch {
          /* fall through */
        }

        const remainingSplashMs = HOME_SPLASH_DURATION_MS - (Date.now() - sessionStartedAt);
        if (remainingSplashMs > 0) {
          await new Promise<void>((resolve) => window.setTimeout(resolve, remainingSplashMs));
        }

        if (!active || currentRequest !== requestId || recoveryRef.current) return;
        void navigate({ to: "/inicio", replace: true });
      } catch {
        if (active && currentRequest === requestId) setCheckingSession(false);
      }
    };

    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        requestId += 1;
        recoveryRef.current = true;
        recoveryLinkRef.current = true;
        setRecovery(true);
        setRecoverySession(true);
        setCheckingSession(false);
      } else if (event === "SIGNED_IN") {
        // Run outside the auth callback so getSession cannot deadlock the client.
        queueMicrotask(() => { if (active) void route(); });
      }
    });
    void route();

    return () => {
      active = false;
      requestId += 1;
      data.subscription.unsubscribe();
    };
  }, [navigate]);

  const google = async () => {
    rememberAuthMethod("google");
    setBusy(true);
    setErr(null);
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin + "/auth" });
    if (r.error) {
      setErr("Não foi possível entrar com o Google. Tente novamente.");
      setBusy(false);
    }
  };

  if (checkingSession) {
    return (
      <main
        className="flex min-h-screen flex-col items-center justify-center gap-5 bg-brand text-cream"
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        <span className="sr-only">Preparando seu espaço no Duvora.</span>
        <div className="relative h-40 w-56" aria-hidden="true">
          <span className="absolute left-4 top-4 size-32 rounded-full border-[6px] border-cream animate-float" />
          <span className="absolute right-4 top-4 size-32 rounded-full border-[6px] border-brand-mint animate-float [animation-delay:400ms]" />
        </div>
        <h1 className="font-serif text-[44px] leading-none animate-rise [animation-delay:350ms]">Duvora</h1>
        <p className="text-sm tracking-[3px] text-brand-soft animate-rise [animation-delay:600ms]">FINANÇAS A DOIS</p>
      </main>
    );
  }

  if (intro && !recovery) return <Intro onDone={() => setIntro(false)} />;

  const action = <AuthEmailForm recovery={recovery} recoverySession={recoverySession} onRecoveryDone={finishRecovery} google={<GoogleButton onClick={google} busy={busy} lastUsed={lastAuthMethod() === "google"} />} />;

  // Desktop: tela dividida (apresentação + entrada). Celular e tablet usam o cartão abaixo.
  if (isDesktop) return <AuthDesktop error={err} action={action} />;

  return (
    <main className="min-h-[100svh] bg-cream">
      <div className="mx-auto flex min-h-[100svh] w-full max-w-[480px] flex-col">
        <header className="relative overflow-hidden rounded-b-[32px] bg-brand text-center">
          <img
            src={authArteTopo}
            alt="Lia e Dan de mãos dadas sob as luzes da rua, com a Aura flutuando acima do casal"
            className="h-[300px] w-full object-cover object-[50%_30%] sm:h-[340px]"
          />
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-brand via-brand/70 to-transparent" />
          <div className="relative -mt-24 flex flex-col items-center gap-2 px-6 pb-14">
            <Logo size={44} className="text-cream animate-pop" />
            <h1 className="font-serif text-4xl leading-none text-cream animate-rise [animation-delay:150ms]">Duvora</h1>
            <p className="text-sm font-medium text-brand-soft">Finanças do casal em um só lugar.</p>
          </div>
        </header>
        <section aria-labelledby="auth-title" className="mx-5 -mt-8 flex flex-col gap-4 rounded-3xl border border-border/50 bg-card px-5 py-5 shadow-(--shadow-float) animate-rise [animation-delay:300ms]">
          <h2 id="auth-title" className="text-center font-serif text-2xl text-foreground">Comecem juntos</h2>
          <p className="-mt-2 text-center text-sm font-medium text-brand">Comece grátis · sem cartão</p>
          {action}
          {err && <p role="alert" className="text-center text-sm font-semibold text-expense-fg">{err}</p>}
          <p className="text-center text-xs leading-relaxed text-muted-foreground">Ao se conectar, vocês compartilham o mesmo ambiente financeiro.</p>
        </section>
        <footer className="mt-auto px-8 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-10 text-center">
          <p className="text-xs text-muted-foreground">Privacidade · Termos</p>
        </footer>
      </div>
    </main>
  );
}
