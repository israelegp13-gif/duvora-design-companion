import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { PersonAvatar } from "@/components/app/Avatar";
import { supabase } from "@/integrations/supabase/client";
import { savePendingInvite } from "@/lib/pending-invite";

export const Route = createFileRoute("/convite/$code")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Convite — Duvora" },
      { name: "description", content: "Você foi convidado para organizar as finanças a dois no Duvora." }, { property: "og:title", content: "Convite — Duvora" }, { property: "og:description", content: "Você foi convidado para organizar as finanças a dois no Duvora." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Invite,
});

function Invite() {
  const { code } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const session = useQuery({ queryKey: ["session-user"], queryFn: async () => (await supabase.auth.getUser()).data.user ?? null });
  const inv = useQuery({
    queryKey: ["invite", code],
    enabled: !!session.data,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_invitation", { _code: code });
      if (error) throw error;
      return data?.[0] ?? null;
    },
  });

  const login = () => {
    savePendingInvite(code);
    navigate({ to: "/auth" });
  };
  const accept = async () => {
    setBusy(true);
    const { error } = await supabase.rpc("accept_invitation", { _code: code });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    await qc.invalidateQueries();
    toast.success("Pronto! Agora vocês compartilham as finanças.");
    navigate({ to: "/inicio", replace: true });
  };

  return (
    <main className="min-h-screen bg-cream">
      <div className="mx-auto w-full max-w-[480px]">
        <header className="flex flex-col items-center gap-2 rounded-b-[32px] bg-brand px-6 pt-12 pb-16 text-center">
          <span className="text-[13px] font-semibold tracking-[3px] text-brand-soft">CONVITE</span>
          <h1 className="font-serif text-[36px] text-primary-foreground">Duvora a dois</h1>
        </header>
        <section className="mx-5 -mt-10 flex flex-col items-center gap-4 rounded-3xl bg-card px-5 py-6 text-center shadow-(--shadow-float)">
          {(session.isLoading || !session.data || inv.isLoading || inv.data?.valid) && (
            <InviteEnvelope
              inviterName={inv.data?.valid ? inv.data.inviter_name : undefined}
              inviterAvatar={inv.data?.valid ? inv.data.inviter_avatar : undefined}
            />
          )}
          {session.isLoading || (session.data && inv.isLoading) ? (
            <p className="text-muted-foreground">Carregando convite...</p>
          ) : !session.data ? (
            <>
              <p className="text-foreground">Você recebeu um convite para compartilhar as finanças no Duvora. Entre com sua conta Google para continuar.</p>
              <button type="button" onClick={login} className="min-h-12 w-full rounded-2xl bg-brand font-bold text-primary-foreground">Entrar para aceitar</button>
            </>
          ) : !inv.data || !inv.data.valid ? (
            <>
              <p className="font-semibold text-expense-fg">{inv.data?.reason ?? "Convite inválido"}</p>
              <p className="text-sm text-muted-foreground">Peça um novo convite ao seu parceiro.</p>
              <Link to="/inicio" className="min-h-12 w-full rounded-2xl border-2 border-brand py-3 font-bold text-brand">Ir para o início</Link>
            </>
          ) : (
            <>
              <p className="text-lg text-foreground">
                <strong>{inv.data.inviter_name}</strong> convidou você para compartilhar o mesmo ambiente financeiro.
              </p>
              <p className="text-sm text-muted-foreground">Vocês dois verão e poderão registrar as mesmas receitas e despesas.</p>
              <button type="button" onClick={accept} disabled={busy} className="min-h-12 w-full rounded-2xl bg-brand font-bold text-primary-foreground transition-transform duration-200 hover:-translate-y-0.5 disabled:opacity-60 active:scale-[0.98] motion-reduce:transition-none">
                {busy ? "Conectando..." : "Aceitar e entrar"}
              </button>
              <Link to="/inicio" className="text-sm font-semibold text-muted-foreground">Agora não</Link>
            </>
          )}
        </section>
      </div>
    </main>
  );
}

function InviteEnvelope({ inviterName, inviterAvatar }: { inviterName?: string; inviterAvatar?: string | null }) {
  return (
    <div className="invite-scene" aria-hidden="true">
      <span className="invite-scene__eyebrow">DUVORA A DOIS</span>
      <span className="invite-scene__spark invite-scene__spark--one">✦</span>
      <span className="invite-scene__spark invite-scene__spark--two">✧</span>
      <div className="invite-envelope">
        <div className="invite-envelope__back" />
        <div className="invite-envelope__letter">
          {inviterName && <PersonAvatar name={inviterName} url={inviterAvatar} size={32} />}
          <span className="invite-envelope__title">CONVITE</span>
          <span className="invite-envelope__from">{inviterName ? `De ${inviterName}` : "Para vocês dois"}</span>
        </div>
        <div className="invite-envelope__fold invite-envelope__fold--left" />
        <div className="invite-envelope__fold invite-envelope__fold--right" />
        <div className="invite-envelope__fold invite-envelope__fold--bottom" />
        <div className="invite-envelope__flap" />
        <span className="invite-envelope__seal">
          <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />
          </svg>
        </span>
      </div>
    </div>
  );
}
