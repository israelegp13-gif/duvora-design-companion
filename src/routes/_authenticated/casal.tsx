import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PersonAvatar } from "@/components/app/Avatar";
import { Confirm } from "@/components/app/Confirm";
import { InviteShare } from "@/components/app/InviteShare";
import { JoinByCode } from "@/components/app/JoinByCode";
import { PageHeader } from "@/components/app/PageHeader";
import { supabase } from "@/integrations/supabase/client";
import { firstName, useCouple } from "@/lib/data";

export const Route = createFileRoute("/_authenticated/casal")({
  head: () => ({ meta: [{ title: "Nosso casal — Duvora" }, { name: "description", content: "Gerencie a conexão do casal no Duvora." }, { property: "og:title", content: "Nosso casal — Duvora" }, { property: "og:description", content: "Gerencie a conexão do casal no Duvora." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: Couple,
});

function Couple() {
  const { data } = useCouple();
  const qc = useQueryClient();
  const disconnect = async () => {
    const { error } = await supabase.rpc("disconnect_partner");
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries();
    toast.success("Parceiro desconectado");
  };

  return (
    <main className="mx-auto w-full app-w">
      <PageHeader eyebrow="CONEXÃO DO CASAL" title="Nosso casal" />
      <section className="mx-5 -mt-5 flex flex-col gap-4 rounded-3xl bg-card px-5 py-5 shadow-(--shadow-float) lg:mt-0 lg:max-w-[880px]">
        <div className="grid grid-cols-2 gap-3">
          {[{ p: data?.me, label: "Você" }, { p: data?.partner, label: "Parceiro" }].map(({ p, label }) => (
            <div key={label} className="flex flex-col items-center gap-2 rounded-2xl bg-cream px-2 py-4 text-center">
              {p ? <PersonAvatar name={p.name} url={p.avatar_url} size={64} /> : <span className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground text-2xl text-muted-foreground">?</span>}
              <span className="w-full truncate font-semibold text-foreground">{p?.name || "Aguardando"}</span>
              <span className="text-xs text-muted-foreground">{label}</span>
            </div>
          ))}
        </div>
        <p className={`rounded-2xl px-4 py-2.5 text-center text-sm font-semibold ${data?.partner ? "bg-income-bg text-income-fg" : "bg-expense-bg text-expense-fg"}`}>
          {data?.partner ? `Conectado com ${firstName(data.partner)}` : "Parceiro ainda não conectado"}
        </p>
        {data?.partner ? (
          <Confirm
            title="Desconectar parceiro?"
            description={`${firstName(data.partner)} deixará de ver e registrar as finanças deste ambiente. As movimentações já registradas continuam com você.`}
            action="Desconectar"
            onConfirm={disconnect}
            trigger={<button type="button" className="min-h-12 rounded-2xl border-2 border-expense-fg font-bold text-expense-fg">Desconectar parceiro</button>}
          />
        ) : (
          <>
            <p className="text-center text-foreground">Convide seu parceiro para compartilharem receitas, despesas e a previsão do saldo.</p>
            <InviteShare />
          </>
        )}
      </section>
      {!data?.partner && (
        <section className="mx-5 mt-3 flex flex-col gap-3 rounded-3xl bg-card px-5 py-5 lg:max-w-[880px]">
          <h2 className="font-serif text-xl text-foreground">Recebeu um convite?</h2>
          <JoinByCode />
        </section>
      )}
      <div className="px-5 py-4 lg:hidden">
        <Link to="/configuracoes" className="flex min-h-11 items-center justify-center font-semibold text-brand">← Voltar às configurações</Link>
      </div>
    </main>
  );
}
