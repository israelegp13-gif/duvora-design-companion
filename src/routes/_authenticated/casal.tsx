import { useState } from "react";
import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, HeartHandshake, LockKeyhole } from "lucide-react";
import { AuraInsights } from "@/components/app/AuraInsights";
import { AuraConversationHistory } from "@/components/app/AuraConversationHistory";
import { toast } from "sonner";
import { PersonAvatar } from "@/components/app/Avatar";
import { Confirm } from "@/components/app/Confirm";
import { InviteShare } from "@/components/app/InviteShare";
import { JoinByCode } from "@/components/app/JoinByCode";
import { PageHeader } from "@/components/app/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { alignmentStatus, answerLabel, compareAlignment, THEME_LABELS } from "@/lib/alignment";
import { useAlignment, useAlignmentComparison } from "@/lib/alignment-data";
import { firstName, useCouple } from "@/lib/data";

export const Route = createFileRoute("/_authenticated/casal")({
  head: () => ({ meta: [{ title: "Nosso casal — Duvora" }, { name: "description", content: "Gerencie a conexão do casal no Duvora." }, { property: "og:title", content: "Nosso casal — Duvora" }, { property: "og:description", content: "Gerencie a conexão do casal no Duvora." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: Couple,
});

function Couple() {
  const { data } = useCouple();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const qc = useQueryClient();
  const alignmentQuery = useAlignment();
  const comparisonQuery = useAlignmentComparison();
  const [meetingDate, setMeetingDate] = useState("");
  const [scheduling, setScheduling] = useState(false);
  const alignment = alignmentQuery.data;
  const comparison = comparisonQuery.data;
  const available = comparison?.available === true && !!comparison.me && !!comparison.partner;
  const status = available
    ? "Alinhamento disponível"
    : alignment?.completed_at && data?.partner && alignment.share_consent && comparison?.partner_completed && !comparison.partner_consented
      ? "Aguardando autorização do parceiro"
      : alignmentStatus({
          exists: !!alignment,
          completed: !!alignment?.completed_at,
          hasPartner: !!data?.partner,
          comparisonAvailable: false,
          partnerCompleted: comparison?.partner_completed,
        });
  const topics = available ? compareAlignment(comparison!.me!, comparison!.partner!).topics : [];

  const disconnect = async () => {
    const { error } = await supabase.rpc("disconnect_partner");
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries();
    toast.success("Parceiro desconectado");
  };

  const scheduleMeeting = async () => {
    if (!meetingDate || scheduling) return;
    setScheduling(true);
    try {
      const { error } = await supabase.rpc("schedule_alignment_meeting", { p_date: meetingDate });
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["alignment-comparison"] });
      toast.success("Reunião de alinhamento agendada.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível agendar a reunião.");
    } finally {
      setScheduling(false);
    }
  };

  if (pathname === "/casal/alinhamento" || pathname.startsWith("/casal/dialogo/")) return <Outlet />;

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

      <section className="mx-5 mt-3 rounded-3xl bg-card p-5 shadow-(--shadow-float) lg:max-w-[880px]">
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-income-bg text-income-fg"><HeartHandshake className="size-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold tracking-[1.5px] text-muted-foreground">CONEXÃO E CONVERSA</p>
            <h2 className="mt-1 font-serif text-xl text-foreground">Alinhamento do casal</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Descubram como cada um enxerga dinheiro, cuidado e planos — sem julgamentos e no ritmo de vocês.</p>
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-cream px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-foreground">Status do questionário</p>
            <p className="mt-0.5 text-sm text-muted-foreground">{alignmentQuery.isLoading ? "Carregando…" : status}</p>
          </div>
          <span className={`size-2.5 shrink-0 rounded-full ${available ? "bg-income-fg" : alignment?.completed_at ? "bg-amber-500" : "bg-muted-foreground"}`} />
        </div>
        <Button
          type="button"
          className="mt-3 min-h-12 w-full rounded-2xl bg-brand text-base text-primary-foreground"
          onClick={() => {
            void navigate({ to: "/casal/alinhamento" }).catch((error) => {
              console.error("[DUVORA] Falha ao abrir o questionário de alinhamento:", error);
              toast.error("Não foi possível abrir o questionário. Atualize a página e tente novamente.");
            });
          }}
        >
          {alignment?.completed_at ? "Ver minhas respostas" : alignment ? "Continuar questionário" : "Começar questionário"}
          <ArrowRight />
        </Button>
        <div className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
          <LockKeyhole className="mt-0.5 size-4 shrink-0" />
          <p>Você pode responder mesmo sem parceiro conectado. Suas respostas são privadas; a comparação só é liberada quando os dois concluem e autorizam.</p>
        </div>
      </section>

      <AuraInsights />
      <AuraConversationHistory />

      {available && (
        <section className="mx-5 mt-3 rounded-3xl bg-card p-5 shadow-(--shadow-float) lg:max-w-[880px]">
          <p className="text-xs font-bold tracking-[1.5px] text-muted-foreground">VISÃO COMPARTILHADA</p>
          <h2 className="mt-1 font-serif text-2xl text-foreground">{compareAlignment(comparison!.me!, comparison!.partner!).title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{compareAlignment(comparison.me!, comparison.partner!).aligned} de 5 temas com respostas iguais. Diferenças são pontos de conversa, não conflitos.</p>
          <div className="mt-4 grid gap-3">
            {topics.map((topic) => (
              <article key={topic.theme} className="rounded-2xl border border-border p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-foreground">{THEME_LABELS[topic.theme]}</h3>
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${topic.status === "aligned" ? "bg-income-bg text-income-fg" : topic.status === "almost" ? "bg-cream text-foreground" : "bg-expense-bg text-expense-fg"}`}>
                    {topic.status === "aligned" ? "Alinhados" : topic.status === "almost" ? "Quase lá" : "Para conversar"}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <div className="rounded-xl bg-cream p-3"><p className="text-xs text-muted-foreground">{comparison!.me!.name}</p><p className="mt-1 font-medium text-foreground">{answerLabel(topic.theme, topic.mine)}</p></div>
                  <div className="rounded-xl bg-cream p-3"><p className="text-xs text-muted-foreground">{comparison!.partner!.name}</p><p className="mt-1 font-medium text-foreground">{answerLabel(topic.theme, topic.theirs)}</p></div>
                </div>
                {topic.status !== "aligned" && <details className="mt-3"><summary className="min-h-10 cursor-pointer py-2 text-sm font-semibold text-brand">Abrir conversa guiada</summary><p className="rounded-xl bg-income-bg p-3 text-sm leading-relaxed text-income-fg">{topic.prompt}</p></details>}
              </article>
            ))}
          </div>
          <div className="mt-5 rounded-2xl bg-cream p-4">
            <div className="flex items-center gap-2"><CalendarDays className="size-5 text-brand" /><h3 className="font-semibold text-foreground">Reunião mensal do casal</h3></div>
            <p className="mt-1 text-sm text-muted-foreground">Reservem um momento para revisar os combinados com calma.</p>
            {comparison!.meeting_date && <p className="mt-2 text-sm font-semibold text-income-fg">Próxima conversa: {new Date(`${comparison!.meeting_date}T12:00:00`).toLocaleDateString("pt-BR")}</p>}
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <Input type="date" value={meetingDate || comparison!.meeting_date || ""} onChange={(event) => setMeetingDate(event.target.value)} min={new Date().toLocaleDateString("en-CA")} className="min-h-12 rounded-xl" aria-label="Data da reunião mensal" />
              <Button type="button" disabled={!meetingDate && !comparison!.meeting_date || scheduling} onClick={() => void scheduleMeeting()} className="min-h-12 rounded-xl bg-brand text-primary-foreground">{scheduling ? "Salvando…" : "Agendar reunião"}</Button>
            </div>
          </div>
        </section>
      )}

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
