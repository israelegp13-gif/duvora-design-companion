import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, CheckCircle2, HeartHandshake, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useCouple } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type Conversation = {
  id: string;
  audience: "couple" | "individual";
  title: string;
  message: string;
  topic: string;
  prompts: unknown;
  status: string;
};

type Participant = {
  conversation_id: string;
  user_id: string;
  current_step: number;
  answers: Record<string, string>;
  agreement: string;
  completed_at: string | null;
  updated_at: string;
};

type Props = {
  conversationId: string;
  onConversationCreated?: (conversationId: string) => void;
};

const FALLBACK_PROMPTS = [
  "O que passou pela sua cabeça ao perceber esse assunto?",
  "O que é mais importante que seu parceiro compreenda sobre como você se sente?",
  "O que você gostaria de entender melhor sobre a perspectiva da outra pessoa?",
  "Que necessidade de vocês dois merece ser considerada nessa situação?",
  "Qual pequeno passo seria realista e positivo para começar?",
];

export function AuraConversationPage({ conversationId, onConversationCreated }: Props) {
  const queryClient = useQueryClient();
  const { data: couple } = useCouple();
  const [draft, setDraft] = useState("");
  const [agreement, setAgreement] = useState("");
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [inviting, setInviting] = useState(false);

  const { data: userId } = useQuery({
    queryKey: ["aura-current-user"],
    queryFn: async () => {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;
      return data.user?.id ?? null;
    },
    staleTime: 60_000,
  });

  const { data: conversation, isLoading: conversationLoading } = useQuery({
    queryKey: ["aura-conversation", conversationId],
    enabled: !!conversationId,
    queryFn: async () => {
      const { data, error } = await supabase.from("aura_conversations").select("*").eq("id", conversationId!).maybeSingle();
      if (error) throw error;
      return data as Conversation | null;
    },
  });

  const { data: participants = [], isLoading: participantsLoading } = useQuery({
    queryKey: ["aura-conversation-participants", conversationId],
    enabled: open && !!conversationId,
    queryFn: async () => {
      const { data, error } = await supabase.from("aura_conversation_participants")
        .select("conversation_id,user_id,current_step,answers,agreement,completed_at,updated_at")
        .eq("conversation_id", conversationId!);
      if (error) throw error;
      return data as Participant[];
    },
  });

  const own = participants.find((participant) => participant.user_id === userId);
  const ownRef = useRef<Participant | undefined>(own);
  ownRef.current = own;
  const ownUpdatedAt = own?.updated_at;
  const ownCurrentStep = own?.current_step;
  const partner = participants.find((participant) => participant.user_id !== userId && participant.completed_at);
  const prompts = useMemo(() => {
    if (!Array.isArray(conversation?.prompts)) return FALLBACK_PROMPTS;
    const clean = conversation.prompts.filter((item): item is string => typeof item === "string" && item.trim().length > 0).slice(0, 8);
    return clean.length >= 2 ? clean : FALLBACK_PROMPTS;
  }, [conversation?.prompts]);

  useEffect(() => {
    const participant = ownRef.current;
    if (!conversationId || !participant) return;
    const savedAnswers = participant.answers && typeof participant.answers === "object" ? participant.answers : {};
    setAnswers(savedAnswers);
    setStep(Math.min(participant.current_step, prompts.length - 1));
    setAgreement(participant.agreement ?? "");
    setDraft(savedAnswers[String(Math.min(participant.current_step, prompts.length - 1))] ?? "");
  }, [conversationId, ownUpdatedAt, ownCurrentStep, prompts.length]);

  const saveProgress = async (nextStep: number, nextAnswers: Record<string, string>, completed: boolean) => {
    if (!conversationId) return false;
    setSaving(true);
    try {
      const { error } = await supabase.rpc("save_aura_conversation_progress", {
        p_conversation_id: conversationId,
        p_current_step: nextStep,
        p_answers: nextAnswers,
        p_agreement: agreement,
        p_completed: completed,
      });
      if (error) throw error;
      setAnswers(nextAnswers);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["aura-conversation", conversationId] }),
        queryClient.invalidateQueries({ queryKey: ["aura-conversation-participants", conversationId] }),
        queryClient.invalidateQueries({ queryKey: ["aura-conversation-history"] }),
      ]);
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar sua conversa.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const next = async () => {
    if (draft.trim().length < 2) {
      toast.error("Escreva um pouco sobre o que você pensa antes de continuar.");
      return;
    }
    const updated = { ...answers, [String(step)]: draft.trim().slice(0, 1200) };
    if (step < prompts.length - 1) {
      const nextStep = step + 1;
      if (await saveProgress(nextStep, updated, false)) {
        setStep(nextStep);
        setDraft(updated[String(nextStep)] ?? "");
      }
      return;
    }
    if (await saveProgress(step, updated, true)) {
      toast.success("Sua parte da conversa foi registrada.");
    }
  };

  const invitePartner = async () => {
    if (!conversation || !couple?.partner || inviting) return;
    setInviting(true);
    try {
      const { data, error } = await supabase.rpc("create_aura_conversation", {
        p_trigger_key: `shared:followup:${conversation.id}`,
        p_audience: "couple",
        p_title: "Vamos conversar sobre isso?",
        p_message: "Você abriu um espaço para conversar com seu parceiro. A Aura preparou um roteiro neutro para que os dois possam se escutar, sem compartilhar suas reflexões privadas.",
        p_topic: "Diálogo do casal",
        p_prompts: [
          "O que cada um gostaria de colocar em palavras sobre esse assunto?",
          "Como essa situação aparece na rotina de vocês?",
          "O que cada um gostaria que o outro compreendesse?",
          "Que necessidade ou prioridade vocês têm em comum?",
          "Que alternativas parecem respeitosas e possíveis para os dois?",
          "Qual pequeno combinado vocês querem experimentar e quando vão revisá-lo?",
        ],
        p_context: { source: "user_invited" },
      });
      if (error) throw error;
      if (typeof data !== "string") throw new Error("Não foi possível abrir a conversa compartilhada.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["notif"] }),
        queryClient.invalidateQueries({ queryKey: ["aura-conversation-history"] }),
      ]);
      toast.success("Convite de conversa enviado ao seu parceiro.");
      onConversationCreated?.(data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível convidar seu parceiro.");
    } finally {
      setInviting(false);
    }
  };
  const back = () => {
    if (step === 0) return;
    const previous = step - 1;
    setStep(previous);
    setDraft(answers[String(previous)] ?? "");
  };

  const loading = conversationLoading || participantsLoading || !userId;
  const isComplete = !!own?.completed_at;
  const bothComplete = conversation?.audience === "individual" ? isComplete : isComplete && !!partner;

  return (
    <main className="mx-auto w-full app-w px-5 pb-28 pt-5">
      <div className="mx-auto w-full max-w-3xl">
        <Link to="/casal" className="inline-flex min-h-11 items-center gap-2 rounded-xl text-sm font-semibold text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
          <ArrowLeft className="size-4" /> Voltar para nosso casal
        </Link>
        <section className="mt-3 space-y-5 rounded-3xl border border-brand/10 bg-cream p-5 shadow-(--shadow-float) sm:p-7">
        {loading ? (
          <div className="py-12 text-center text-sm text-muted-foreground">Preparando a conversa…</div>
        ) : !conversation || !own ? (
          <div className="py-10 text-center text-sm text-muted-foreground">Esta conversa não está disponível para sua conta.</div>
        ) : (
          <>
            <header className="text-left">
              <div className="mb-2 flex size-11 items-center justify-center rounded-2xl bg-income-bg text-income-fg"><Sparkles className="size-5" /></div>
              <p className="text-[10px] font-bold tracking-[1.6px] text-brand">DUVORA · AURA</p>
              <h1 className="font-serif text-2xl font-normal text-brand">{conversation.title}</h1>
              <p className="text-sm leading-relaxed text-muted-foreground">{conversation.message}</p>
            </header>

            <div className="rounded-2xl border border-brand/10 bg-card p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-brand">{conversation.topic}</span>
                <span className="text-xs text-muted-foreground">{isComplete ? "Sua etapa concluída" : `Etapa ${step + 1} de ${prompts.length}`}</span>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${isComplete ? 100 : ((step + 1) / prompts.length) * 100}%` }} />
              </div>
            </div>

            {!isComplete ? (
              <section className="space-y-3">
                <div className="flex items-start gap-2">
                  <HeartHandshake className="mt-0.5 size-5 shrink-0 text-brand" />
                  <h3 className="font-semibold leading-relaxed text-foreground">{prompts[step]}</h3>
                </div>
                <Textarea
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  maxLength={1200}
                  rows={5}
                  placeholder="Escreva com sinceridade. Não existe resposta certa."
                  className="resize-none rounded-2xl border-brand/15 bg-card"
                />
                {step === prompts.length - 1 && (
                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-foreground" htmlFor="aura-agreement">Um pequeno combinado (opcional)</label>
                    <Textarea id="aura-agreement" value={agreement} onChange={(event) => setAgreement(event.target.value)} maxLength={600} rows={2} placeholder="Qual atitude concreta vocês gostariam de experimentar?" className="resize-none rounded-2xl border-brand/15 bg-card" />
                  </div>
                )}
                <div className="flex items-center justify-between gap-2">
                  <Button type="button" variant="ghost" onClick={back} disabled={step === 0 || saving} className="rounded-xl text-brand"><ArrowLeft /> Voltar</Button>
                  <Button type="button" onClick={() => void next()} disabled={saving} className="rounded-xl bg-brand text-primary-foreground">
                    {saving ? "Salvando…" : step === prompts.length - 1 ? "Concluir minha parte" : "Próxima etapa"} <ArrowRight />
                  </Button>
                </div>
              </section>
            ) : (
              <section className="rounded-2xl bg-income-bg p-4">
                <div className="flex items-center gap-2 font-semibold text-income-fg"><CheckCircle2 className="size-5" /> {bothComplete ? "Conversa concluída pelos dois" : "Sua parte foi concluída"}</div>
                <p className="mt-2 text-sm leading-relaxed text-income-fg">
                  {conversation.audience === "individual"
                    ? "Você registrou suas reflexões. Volte a elas quando quiser e escolha um próximo passo que faça sentido para você."
                    : bothComplete
                      ? "Agora vocês podem conhecer o que cada um compartilhou e construir um combinado em conjunto."
                      : "Quando seu parceiro concluir a parte dele, as respostas compartilhadas ficarão disponíveis aqui. As reflexões permanecem privadas enquanto cada pessoa está respondendo."}
                </p>
              </section>
            )}

            {isComplete && conversation.audience === "individual" && (
              <section className="space-y-3">
                <h3 className="font-serif text-xl text-brand">Suas reflexões</h3>
                {prompts.map((prompt, index) => (
                  <article key={index} className="rounded-2xl border border-border bg-card p-3">
                    <p className="text-xs font-semibold text-muted-foreground">{prompt}</p>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">{own.answers?.[String(index)] || "Sem resposta registrada."}</p>
                  </article>
                ))}
              </section>
            )}

            {isComplete && conversation.audience === "individual" && couple?.partner && (
              <section className="rounded-2xl border border-brand/15 bg-card p-4">
                <h3 className="font-semibold text-foreground">Quer abrir esse diálogo com seu parceiro?</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Você pode convidá-lo para uma nova conversa guiada. Suas respostas privadas não serão compartilhadas; o convite leva apenas o tema e um roteiro neutro.</p>
                <Button type="button" onClick={() => void invitePartner()} disabled={inviting} className="mt-3 w-full rounded-xl bg-brand text-primary-foreground">
                  {inviting ? "Preparando convite…" : "Convidar meu parceiro para conversar"} <ArrowRight />
                </Button>
              </section>
            )}

            {bothComplete && conversation.audience === "couple" && partner && (
              <section className="space-y-3">
                <h3 className="font-serif text-xl text-brand">O que vocês compartilharam</h3>
                {prompts.map((prompt, index) => (
                  <article key={index} className="rounded-2xl border border-border bg-card p-3">
                    <p className="text-xs font-semibold text-muted-foreground">{prompt}</p>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl bg-cream p-3">
                        <p className="text-[11px] font-bold text-brand">VOCÊ</p>
                        <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">{own.answers?.[String(index)] || "Sem resposta registrada."}</p>
                      </div>
                      <div className="rounded-xl bg-cream p-3">
                        <p className="text-[11px] font-bold text-brand">PARCEIRO(A)</p>
                        <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">{partner.answers?.[String(index)] || "Sem resposta registrada."}</p>
                      </div>
                    </div>
                  </article>
                ))}
                {(own.agreement || partner.agreement) && (
                  <div className="rounded-2xl bg-income-bg p-4">
                    <p className="text-xs font-bold text-income-fg">COMBINADOS REGISTRADOS</p>
                    {own.agreement && <p className="mt-2 text-sm text-income-fg"><strong>Você:</strong> {own.agreement}</p>}
                    {partner.agreement && <p className="mt-2 text-sm text-income-fg"><strong>Parceiro(a):</strong> {partner.agreement}</p>}
                  </div>
                )}
              </section>
            )}
            <p className="text-[11px] leading-relaxed text-muted-foreground">A Aura facilita a conversa, mas não julga, diagnostica ou decide por vocês. Cada pessoa controla o que registra; as respostas só são compartilhadas depois da conclusão individual.</p>
          </>
        )}
      </section>
      </div>
    </main>
  );
}
