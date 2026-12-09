import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { InviteShare } from "@/components/app/InviteShare";
import { JoinByCode } from "@/components/app/JoinByCode";
import { firstName, useCouple } from "@/lib/data";
import { WELCOMED_KEY } from "@/lib/pending-invite";

export const Route = createFileRoute("/_authenticated/boas-vindas")({
  head: () => ({ meta: [{ title: "Boas-vindas — Duvora" }, { name: "description", content: "Organize suas finanças no seu ritmo. Conecte-se com alguém quando fizer sentido." }, { property: "og:title", content: "Boas-vindas — Duvora" }, { property: "og:description", content: "Organize suas finanças no seu ritmo. Conecte-se com alguém quando fizer sentido." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: Welcome,
});

function Welcome() {
  const { data } = useCouple();
  useEffect(() => localStorage.setItem(WELCOMED_KEY, "1"), []);
  return (
    <main className="mx-auto w-full max-w-[480px]">
      <header className="flex flex-col items-center gap-2 rounded-b-[32px] bg-brand px-6 pt-10 pb-16 text-center">
        <span className="text-[13px] font-semibold tracking-[3px] text-brand-soft">BOAS-VINDAS</span>
        <h1 className="font-serif text-[36px] leading-tight text-primary-foreground">Olá, {firstName(data?.me, "")}!</h1>
        <p className="max-w-[320px] text-brand-soft">Você pode começar no seu ritmo. Se fizer sentido para você, convide alguém para compartilhar receitas, despesas e a previsão do saldo.</p>
      </header>
      <section className="mx-5 -mt-10 flex flex-col gap-4 rounded-3xl bg-card px-5 py-6 shadow-(--shadow-float)">
        <h2 className="font-serif text-xl text-foreground">Convidar alguém</h2>
        {data?.partner ? <p className="text-foreground">Vocês já estão conectados com {firstName(data.partner)}.</p> : <InviteShare />}
      </section>
      <section className="mx-5 mt-3 flex flex-col gap-3 rounded-3xl bg-card px-5 py-5">
        <h2 className="font-serif text-xl text-foreground">Recebeu um convite?</h2>
        <JoinByCode />
      </section>
      <div className="px-5 py-5">
        <Link to="/inicio" className="flex min-h-12 items-center justify-center rounded-2xl text-base font-bold text-brand">Fazer isso depois</Link>
      </div>
    </main>
  );
}
