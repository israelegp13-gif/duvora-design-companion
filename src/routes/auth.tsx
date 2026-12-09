import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { loadCouple } from "@/lib/data";
import { Intro, INTRO_KEY } from "@/components/app/Intro";
import { Logo } from "@/components/app/Logo";
import { takePendingInvite, WELCOMED_KEY } from "@/lib/pending-invite";

const HOME_SPLASH_DURATION_MS = 5_000;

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
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [intro, setIntro] = useState(() => !localStorage.getItem(INTRO_KEY));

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

        if (!active || currentRequest !== requestId) return;
        void navigate({ to: "/inicio", replace: true });
      } catch {
        if (active && currentRequest === requestId) setCheckingSession(false);
      }
    };

    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN") void route();
    });
    void route();

    return () => {
      active = false;
      requestId += 1;
      data.subscription.unsubscribe();
    };
  }, [navigate]);

  const google = async () => {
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

  if (intro) return <Intro onDone={() => setIntro(false)} />;

  return (
    <main className="min-h-[100svh] bg-cream">
      <div className="mx-auto flex min-h-[100svh] w-full max-w-[480px] flex-col">
        <header className="flex flex-col items-center gap-2.5 rounded-b-[32px] bg-brand px-6 pt-12 pb-16 text-center sm:pt-16">
          <Logo size={68} className="text-cream animate-pop" />
          <span className="text-[12px] font-semibold tracking-[3px] text-brand-soft animate-rise">FINANÇAS A DOIS</span>
          <h1 className="font-serif text-5xl leading-none text-cream animate-rise [animation-delay:150ms]">Duvora</h1>
          <p className="pt-1 font-semibold text-cream">Duas vidas. Um caminho em comum.</p>
          <p className="max-w-[300px] text-sm leading-relaxed text-brand-soft">Organizem as finanças juntos e planejem o que vem pela frente.</p>
        </header>
        <section aria-labelledby="auth-title" className="mx-5 -mt-8 flex flex-col gap-4 rounded-3xl border border-border/50 bg-card px-5 py-5 shadow-(--shadow-float) animate-rise [animation-delay:300ms]">
          <h2 id="auth-title" className="text-center font-serif text-2xl text-foreground">Comecem juntos</h2>
          <button
            type="button"
            onClick={google}
            disabled={busy}
            className="flex min-h-12 items-center justify-center gap-[10px] rounded-full border border-[#747775] bg-white px-3 text-[14px] font-medium text-[#1F1F1F] transition-[background-color,box-shadow,transform] duration-200 hover:bg-[#f8f9fa] hover:shadow-sm active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:opacity-60"
          >
            <svg width="18" height="18" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
            {busy ? "Abrindo o Google..." : "Continuar com Google"}
          </button>
          {err && <p role="alert" className="text-center text-sm font-semibold text-expense-fg">{err}</p>}
          <p className="text-center text-xs leading-relaxed text-muted-foreground">Ao se conectar, vocês compartilham o mesmo ambiente financeiro.</p>
        </section>
        <footer className="mt-auto px-8 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-10 text-center">
          <p className="text-[11px] font-medium tracking-[0.12em] text-muted-foreground/80">UM ESPAÇO PARA CONSTRUIR PLANOS A DOIS</p>
        </footer>
      </div>
    </main>
  );
}
