import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type CSSProperties } from "react";
import { toast } from "sonner";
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
  const [envelopeOpen, setEnvelopeOpen] = useState(false);
  const [envelopeRevealed, setEnvelopeRevealed] = useState(false);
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
              open={envelopeOpen}
              onOpen={() => setEnvelopeOpen(true)}
              onReveal={() => setEnvelopeRevealed(true)}
            />
          )}
          {session.isLoading || (session.data && inv.isLoading) ? (
            <p className="text-muted-foreground">Carregando convite...</p>
          ) : !session.data ? (
            envelopeRevealed ? (
              <>
                <p className="text-foreground">Você recebeu um convite para compartilhar as finanças no Duvora. Entre com sua conta Google para continuar.</p>
                <button type="button" onClick={login} className="min-h-12 w-full rounded-2xl bg-brand font-bold text-primary-foreground transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.98] motion-reduce:transition-none">Entrar para aceitar</button>
              </>
            ) : <p className="text-sm font-medium text-muted-foreground">Toque no envelope para abrir seu convite.</p>
          ) : !inv.data || !inv.data.valid ? (
            <>
              <p className="font-semibold text-expense-fg">{inv.data?.reason ?? "Convite inválido"}</p>
              <p className="text-sm text-muted-foreground">Peça um novo convite ao seu parceiro.</p>
              <Link to="/inicio" className="min-h-12 w-full rounded-2xl border-2 border-brand py-3 font-bold text-brand">Ir para o início</Link>
            </>
          ) : envelopeRevealed ? (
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
          ) : (
            <p className="text-sm font-medium text-muted-foreground">Toque no envelope para abrir seu convite.</p>
          )}
        </section>
      </div>
    </main>
  );
}

function InviteEnvelope({ inviterName, open, onOpen, onReveal }: { inviterName?: string; open: boolean; onOpen: () => void; onReveal: () => void }) {
  const displayName = inviterName?.trim() || "SEU PARCEIRO";
  const nameLine = displayName.toLocaleUpperCase("pt-BR").slice(0, 26);
  const rand = (i: number) => {
    const value = Math.sin(i * 127.1) * 43758.5453;
    return value - Math.floor(value);
  };
  const stars = Array.from({ length: 70 }, (_, i) => ({
    x: rand(i) * 360,
    y: rand(i + 99) * 430,
    r: 0.5 + rand(i + 7) * 1.2,
    twinkle: i % 3 === 0,
    delay: rand(i + 3) * 2.6,
    opacity: 0.35 + rand(i + 5) * 0.4,
  }));
  const glints = Array.from({ length: 28 }, (_, i) => ({
    x: rand(i + 300) * 360,
    y: 445 + rand(i + 400) * 59,
    r: 0.6 + rand(i + 500) * 1.1,
    opacity: 0.35 + rand(i + 600) * 0.5,
  }));
  const rays = Array.from({ length: 14 }, (_, i) => {
    const angle = i * Math.PI * 2 / 14;
    return {
      dx: Math.cos(angle) * (60 + rand(i) * 40),
      dy: Math.sin(angle) * (60 + rand(i + 9) * 40),
    };
  });
  const starPoints = Array.from({ length: 24 }, (_, i) => {
    const angle = i * Math.PI / 12 - Math.PI / 2;
    const radius = i % 2 ? 13 : 36;
    return `${(180 + radius * Math.cos(angle)).toFixed(1)},${(100 + radius * Math.sin(angle)).toFixed(1)}`;
  }).join(" ");
  const artworkClass = "duvora-invite-art" + (open ? " open" : "");

  return (
    <button
      type="button"
      className="duvora-invite-button"
      onClick={onOpen}
      aria-label={open ? "Convite aberto" : "Toque para abrir o convite"}
      aria-expanded={open}
    >
      <svg
        className={artworkClass}
        viewBox="0 0 360 504"
        aria-hidden="true"
        onTransitionEnd={(event) => {
          const target = event.target;
          if (open && target instanceof SVGElement && target.classList.contains("invite-letter") && event.propertyName === "transform") onReveal();
        }}
      >
        <defs>
          <linearGradient id="invite-background" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--brand)" />
            <stop offset="1" stopColor="var(--background)" />
          </linearGradient>
          <linearGradient id="invite-glow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--brand)" stopOpacity="0" />
            <stop offset="1" stopColor="var(--brand-mint)" />
          </linearGradient>
          <linearGradient id="invite-seal-fill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--brand)" />
            <stop offset="1" stopColor="var(--ok)" />
          </linearGradient>
          <clipPath id="invite-envelope-window">
            <rect x="0" y="0" width="360" height="440" />
          </clipPath>
        </defs>
        <rect width="360" height="504" fill="url(#invite-background)" />
        <rect y="400" width="360" height="104" fill="url(#invite-glow)" />
        <g className="invite-stars">
          {stars.map((star, i) => (
            <circle
              key={i}
              cx={star.x}
              cy={star.y}
              r={star.r}
              fill="var(--primary-foreground)"
              opacity={star.twinkle ? undefined : star.opacity}
              className={star.twinkle ? "invite-twinkle" : undefined}
              style={star.twinkle ? { animationDelay: `${star.delay}s` } : undefined}
            />
          ))}
          {glints.map((glint, i) => (
            <circle key={`g-${i}`} cx={glint.x} cy={glint.y} r={glint.r} fill={i % 2 ? "var(--brand-soft)" : "var(--primary-foreground)"} opacity={glint.opacity} />
          ))}
        </g>
        <g clipPath="url(#invite-envelope-window)">
          <polygon className="invite-envelope-back" points="40,240 180,150 320,240" fill="var(--ok)" />
          <rect x="40" y="240" width="280" height="200" fill="var(--brand-mint)" />
          <g className="invite-letter">
            <rect x="85" y="50" width="190" height="300" rx="16" fill="var(--invite-paper)" />
            <polygon points={starPoints} fill="var(--brand-soft)" />
            <text x="180" y="176" textAnchor="middle" fontFamily="Georgia,serif" fontSize="29" fontWeight="700" fill="var(--invite-ink)" letterSpacing="-1.2">DUVORA</text>
            <text x="180" y="207" textAnchor="middle" fontFamily="Georgia,serif" fontSize="22" fill="var(--invite-ink)" letterSpacing="1">A DOIS</text>
            <g fontFamily="Arial,sans-serif" fontSize="10" fill="var(--invite-ink)" textAnchor="middle">
              <text x="180" y="238">Receitas, despesas e planos</text>
              <text x="180" y="253">para organizar em conjunto.</text>
              <text x="180" y="285" fontWeight="700" letterSpacing="1.2">CONVITE DE</text>
              <text x="180" y="305" fontWeight="700" fontSize="12" textLength="156" lengthAdjust="spacingAndGlyphs">{nameLine}</text>
            </g>
          </g>
          <polygon points="40,240 180,345 320,240 320,440 40,440" fill="var(--brand-mint)" />
          <polygon points="40,240 180,345 40,440" fill="var(--brand)" opacity=".08" />
          <polygon points="320,240 180,345 320,440" fill="var(--brand)" opacity=".12" />
          <polygon className="invite-flap" points="40,240 320,240 180,345" fill="var(--brand-soft)" />
        </g>
        <g className="invite-seal">
          <circle cx="180" cy="335" r="17" fill="url(#invite-seal-fill)" />
          <circle cx="180" cy="335" r="12" fill="none" stroke="var(--primary-foreground)" strokeOpacity=".55" strokeWidth="1" />
          <text x="180" y="340" textAnchor="middle" fontFamily="Georgia,serif" fontSize="14" fontWeight="700" fill="var(--primary-foreground)">D</text>
        </g>
        <g className="invite-burst">
          {rays.map((ray, i) => (
            <circle key={i} cx="180" cy="335" r="2.2" fill="var(--brand-soft)" style={{ "--dx": `${ray.dx.toFixed(0)}px`, "--dy": `${ray.dy.toFixed(0)}px` } as CSSProperties} />
          ))}
        </g>
        <g className="invite-closed-label" fontFamily="Georgia,serif" fill="var(--primary-foreground)" textAnchor="middle">
          <text x="180" y="392" fontSize="12" letterSpacing="3" opacity=".85">CONVITE PARA</text>
          <text x="180" y="414" fontSize="17" fontWeight="700" letterSpacing="2" textLength="250" lengthAdjust="spacingAndGlyphs">{nameLine}</text>
          <text className="invite-hint" x="180" y="474" fontFamily="Arial,sans-serif" fontSize="11" letterSpacing="1">TOQUE PARA ABRIR</text>
        </g>
        <g className="invite-reveal invite-reveal--main" fontFamily="Georgia,serif" fontWeight="700" fill="var(--primary-foreground)" textAnchor="middle" letterSpacing="4">
          <text x="180" y="388" fontSize="20">FINANÇAS</text>
          <text x="180" y="414" fontSize="20">A DOIS</text>
        </g>
        <text className="invite-reveal invite-reveal--tagline" x="180" y="474" textAnchor="middle" fontFamily="Arial,sans-serif" fontWeight="600" fontSize="11" fill="var(--primary-foreground)">UM SÓ LUGAR PARA VOCÊS</text>
      </svg>
    </button>
  );
}
