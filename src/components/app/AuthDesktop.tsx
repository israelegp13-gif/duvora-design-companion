import { Link } from "@tanstack/react-router";
import { authArteTopo } from "@/assets/auth-arte-topo";
import { ArrowLeft, Lock } from "lucide-react";
import type { ReactNode } from "react";
import { Logo } from "@/components/app/Logo";

/**
 * Tela de entrada no desktop (lg): painel de apresentação à esquerda e acesso à direita.
 * O botão de entrada (`action`) e o erro vêm da AuthPage, que mantém toda a lógica de login.
 */
export function AuthDesktop({ action, error }: { action: ReactNode; error: string | null }) {
  return (
    <main className="grid min-h-screen grid-cols-2 bg-cream">
      <aside aria-label="Apresentação do Duvora" className="relative flex flex-col overflow-hidden bg-brand px-12 py-10 text-primary-foreground">
        <div className="flex items-center gap-2.5">
          <Logo size={40} />
          <span className="text-[28px] leading-none font-bold tracking-tight">duvora</span>
        </div>

        <div className="relative z-10 my-auto max-w-[460px] py-16">
          <p className="animate-rise text-xs font-medium tracking-wide text-brand-mint">CONEXÃO HUMANA. INTELIGÊNCIA FINANCEIRA.</p>
          <p className="animate-rise mt-3 text-5xl leading-[1.12] font-medium [animation-delay:120ms]">
            O próximo capítulo <br />é de vocês.
          </p>
          <p className="animate-rise mt-5 max-w-[420px] text-sm leading-relaxed text-brand-soft [animation-delay:240ms]">
            O dinheiro não precisa ser motivo de distância. Construam uma relação com mais diálogo, tranquilidade e sonhos compartilhados.
          </p>
          <img
            src={authArteTopo}
            alt="Lia e Dan de mãos dadas sob as luzes da rua, com a Aura flutuando acima do casal"
            className="animate-rise mt-8 aspect-[16/9] w-full max-w-[460px] rounded-3xl object-cover object-[50%_30%] [animation-delay:300ms]"
          />
          <p className="animate-rise mt-8 flex items-center gap-2 text-xs text-brand-mint [animation-delay:360ms]">
            <Lock aria-hidden="true" className="size-3.5" />
            Seu espaço individual é sempre privado.
          </p>
        </div>

        <p className="relative z-10 text-xs text-brand-soft">duvora · Pequenos alinhamentos. Grandes conquistas.</p>
        <Logo size={420} className="pointer-events-none absolute -right-24 -bottom-16 text-white/[0.05]" />
      </aside>

      <section aria-labelledby="auth-title" className="flex flex-col px-12 py-10">
        <div className="m-auto w-full max-w-[380px]">
          <Link to="/" className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-medium text-brand hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50">
            <ArrowLeft aria-hidden="true" className="size-4" />
            Voltar ao início
          </Link>

          <p className="mt-10 text-[11px] font-medium tracking-wide text-brand">SEU NOVO COMEÇO</p>
          <h1 id="auth-title" className="mt-3 text-[32px] leading-tight font-medium text-foreground">Que bom ter você aqui.</h1>
          <p className="mt-3 text-sm text-muted-foreground">Finanças do casal em um só lugar. Comece grátis · sem cartão.</p>

          <div className="mt-8 flex flex-col gap-4">
            {action}
            {error && <p role="alert" className="text-center text-sm font-semibold text-expense-fg">{error}</p>}
            <p className="text-center text-xs leading-relaxed text-muted-foreground">Ao se conectar, vocês compartilham o mesmo ambiente financeiro.</p>
          </div>

          <p className="mt-12 text-center text-xs text-muted-foreground">Privacidade · Termos</p>
        </div>
      </section>
    </main>
  );
}
