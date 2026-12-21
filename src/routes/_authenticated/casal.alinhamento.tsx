import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, Download, LockKeyhole, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AlignmentAura } from "@/components/app/AlignmentAura";
import { Confirm } from "@/components/app/Confirm";
import { NotificationsBell } from "@/components/app/NotificationsBell";
import { PageHeader } from "@/components/app/PageHeader";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { saveAlignment, useAlignment, useAlignmentComparison } from "@/lib/alignment-data";
import {
  alignmentSuggestions, canContinue,
  questionnaireProgress, questionnaireSteps, type AlignmentAnswers, type QuestionId,
} from "@/lib/alignment";
import { useCouple } from "@/lib/data";

export const Route = createFileRoute("/_authenticated/casal/alinhamento")({
  head: () => ({ meta: [
    { title: "Alinhamento financeiro — Duvora" },
    { name: "description", content: "Um questionário privado e acolhedor para o casal conversar sobre dinheiro, cuidado e planos." },
    { property: "og:title", content: "Alinhamento financeiro — Duvora" },
    { property: "og:description", content: "Um questionário privado e acolhedor para o casal conversar sobre dinheiro, cuidado e planos." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: AlignmentPage,
});

type Option = { value: string; label: string };
function OptionList({ value, options, onChange, label }: { value?: string | undefined; options: Option[]; onChange: (value: string) => void; label: string }) {
  return (
    <div className="grid gap-2" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button key={option.value} type="button" role="radio" aria-checked={value === option.value} onClick={() => onChange(option.value)}
          className={`flex min-h-12 items-center justify-between rounded-2xl border-2 px-4 py-3 text-left text-[15px] font-semibold transition-all ${value === option.value ? "border-brand bg-income-bg text-income-fg" : "border-border bg-card text-foreground hover:border-brand/50"}`}>
          <span>{option.label}</span>{value === option.value && <Check className="size-5 shrink-0" aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
}

function MultiList({ values, options, onChange, label }: { values: string[]; options: readonly string[] | Option[]; onChange: (values: string[]) => void; label: string }) {
  const normalized = options.map((option) => typeof option === "string" ? { value: option, label: option } : option);
  const toggle = (value: string) => onChange(values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {normalized.map((option) => {
        const selected = values.includes(option.value);
        return <button key={option.value} type="button" aria-pressed={selected} onClick={() => toggle(option.value)}
          className={`min-h-12 rounded-2xl border-2 px-4 py-2 text-left text-sm font-semibold transition-colors ${selected ? "border-brand bg-income-bg text-income-fg" : "border-border bg-card text-foreground"}`}>
          {option.label}
        </button>;
      })}
    </div>
  );
}

function AlignmentConstruction() {
  return (
    <header className="relative mx-auto flex w-full max-w-[760px] flex-col items-center px-5 pt-5 pb-2 text-center">
      <div className="absolute top-4 right-4 z-10"><NotificationsBell /></div>
      <div className="relative flex h-[132px] w-full max-w-[320px] items-center justify-center overflow-hidden" role="img" aria-label="Duas partes se aproximam, se conectam e formam uma ponte iluminada pela Aura, simbolizando construção em conjunto">
        <div className="construction-glow absolute h-24 w-56 rounded-full bg-[#A9B9A6]/35 blur-2xl" />
        <svg viewBox="0 0 320 132" className="relative h-full w-full" fill="none" aria-hidden="true">
          <path className="construction-orbit" d="M34 68C64 10 256 10 286 68" stroke="#A9B9A6" strokeWidth="1.5" strokeDasharray="4 7" />
          <path className="construction-left" d="M43 75 78 55 111 75 111 91 78 111 43 91Z" fill="#A9B9A6" stroke="#263F36" strokeOpacity=".35" strokeWidth="1.5"/>
          <path className="construction-right" d="m277 75-35-20-33 20v16l33 20 35-20Z" fill="#C98F72" stroke="#263F36" strokeOpacity=".35" strokeWidth="1.5"/>
          <path className="construction-bridge" d="M108 82h104" stroke="#263F36" strokeWidth="5" strokeLinecap="round" strokeDasharray="104" strokeDashoffset="104"/>
          <path className="construction-bridge-soft" d="M112 82h96" stroke="#EDE9DF" strokeWidth="2" strokeLinecap="round"/>
          <circle className="construction-spark spark-one" cx="160" cy="43" r="3" fill="#C98F72"/>
          <circle className="construction-spark spark-two" cx="132" cy="35" r="2" fill="#A9B9A6"/>
          <circle className="construction-spark spark-three" cx="188" cy="35" r="2" fill="#A9B9A6"/>
          <circle className="construction-core" cx="160" cy="82" r="15" fill="#263F36" stroke="#A9B9A6" strokeWidth="3"/>
          <path d="M154 82h12M160 76v12" stroke="#EDE9DF" strokeWidth="2" strokeLinecap="round"/>
        </svg>
        <span className="sr-only">Construindo entendimento, alinhando expectativas e encontrando caminhos juntos.</span>
      </div>
      <p className="mt-1 text-[11px] font-bold tracking-[.22em] text-brand">UM ESPAÇO PARA VOCÊS DOIS</p>
      <h1 className="mt-2 max-w-lg font-serif text-[25px] leading-tight text-foreground sm:text-[29px]">Cada resposta constrói um caminho melhor.</h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">Aos poucos, vocês alinham expectativas, reconhecem o que importa e encontram soluções que fazem sentido para a vida a dois.</p>
      <style>{`
        @keyframes build-left { 0%,12% { transform: translateX(-13px); } 42%,82% { transform: translateX(0); } 100% { transform: translateX(-13px); } }
        @keyframes build-right { 0%,12% { transform: translateX(13px); } 42%,82% { transform: translateX(0); } 100% { transform: translateX(13px); } }
        @keyframes build-bridge { 0%,28% { stroke-dashoffset:104; opacity:.2; } 48%,82% { stroke-dashoffset:0; opacity:1; } 100% { stroke-dashoffset:104; opacity:.2; } }
        @keyframes build-core { 0%,35% { transform: scale(.65); opacity:.55; } 52%,82% { transform: scale(1); opacity:1; } 100% { transform: scale(.65); opacity:.55; } }
        @keyframes build-spark { 0%,30%,100% { opacity:0; transform: translateY(5px) scale(.5); } 52%,78% { opacity:1; transform: translateY(0) scale(1); } }
        @keyframes build-glow { 0%,30%,100% { opacity:.25; transform: scale(.8); } 55%,82% { opacity:.85; transform: scale(1.15); } }
        .construction-left { transform-box:fill-box; transform-origin:center; animation:build-left 5s ease-in-out infinite; }
        .construction-right { transform-box:fill-box; transform-origin:center; animation:build-right 5s ease-in-out infinite; }
        .construction-bridge { animation:build-bridge 5s ease-in-out infinite; }
        .construction-core { transform-box:fill-box; transform-origin:center; animation:build-core 5s ease-in-out infinite; }
        .construction-spark { transform-box:fill-box; transform-origin:center; animation:build-spark 5s ease-in-out infinite; }
        .spark-two { animation-delay:.18s; } .spark-three { animation-delay:.32s; }
        .construction-glow { animation:build-glow 5s ease-in-out infinite; }
        .construction-orbit { stroke-dasharray:3 8; animation:spin 24s linear infinite; transform-origin:center; }
        @media (prefers-reduced-motion: reduce) {
          .construction-left,.construction-right,.construction-bridge,.construction-core,.construction-spark,.construction-glow,.construction-orbit { animation:none !important; }
          .construction-bridge { stroke-dashoffset:0; opacity:1; }
        }
      `}</style>
    </header>
  );
}

function AlignmentPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: couple, isLoading: coupleLoading } = useCouple();
  const ownQuery = useAlignment();
  const comparisonQuery = useAlignmentComparison();
  const own = ownQuery.data;
  const [answers, setAnswers] = useState<AlignmentAnswers>({});
  const [step, setStep] = useState<QuestionId>("accounts");
  const [mode, setMode] = useState<"questions" | "summary" | "completed">("questions");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const initialized = useRef("");

  useEffect(() => {
    if (!couple?.userId || !ownQuery.isSuccess || initialized.current === couple.userId) return;
    initialized.current = couple.userId;
    const restored = own?.answers ?? {};
    setAnswers(restored);
    setConsent(own?.share_consent ?? false);
    if (own?.completed_at) setMode("completed");
    else if (own?.current_step === "conclusion") setMode("summary");
    else {
      const available = questionnaireSteps(restored);
      const saved = available.includes(own?.current_step as QuestionId) ? own!.current_step as QuestionId : available[0]!;
      setStep(saved);
    }
  }, [couple?.userId, own, ownQuery.isSuccess]);

  useEffect(() => { document.getElementById("alignment-question")?.focus(); }, [step, mode]);

  const steps = useMemo(() => questionnaireSteps(answers), [answers]);
  const progress = questionnaireProgress(answers, step);
  const suggestions = alignmentSuggestions(answers);

  const setField = <K extends keyof AlignmentAnswers>(key: K, value: AlignmentAnswers[K]) => { setSaveState("idle"); setAnswers((current) => ({ ...current, [key]: value })); };
  const invalidate = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["alignment"] }),
      qc.invalidateQueries({ queryKey: ["alignment-comparison"] }),
    ]);
  };
  const persist = async (nextStep: string, nextAnswers = answers, completedAt: string | null = null, shareConsent = false) => {
    if (!couple?.userId) throw new Error("Sessão não encontrada");
    await saveAlignment({ userId: couple.userId, answers: nextAnswers, currentStep: nextStep, completedAt, shareConsent });
    await invalidate();
  };
  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true); setSaveState("saving");
    try { await action(); setSaveState("saved"); } catch (error) { setSaveState("error"); toast.error(error instanceof Error ? error.message : "Não foi possível guardar. Tente novamente."); }
    finally { setBusy(false); }
  };

  const goNext = (nextAnswers = answers) => run(async () => {
    if (!canContinue(step, nextAnswers)) { toast.error("Escolha uma resposta para continuar."); return; }
    const index = steps.indexOf(step);
    const next = steps[index + 1];
    if (next) {
      await persist(next, nextAnswers);
      setStep(next);
    } else {
      await persist("conclusion", nextAnswers);
      setMode("summary");
    }
  });
  const goBack = () => run(async () => {
    const index = steps.indexOf(step);
    const previous = steps[index - 1];
    if (!previous) { await persist(step); await navigate({ to: "/casal" }); return; }
    await persist(previous);
    setStep(previous);
  });
  const finish = () => run(async () => {
    const completedAt = new Date().toISOString();
    await persist("conclusion", answers, completedAt, consent);
    setMode("completed");
    toast.success(consent ? "Questionário concluído. Você autorizou a comparação." : "Questionário concluído e mantido privado.");
  });
  const redo = () => run(async () => {
    await persist("accounts", answers, null, false);
    setStep("accounts"); setConsent(false); setMode("questions");
    toast.success("Suas respostas foram reabertas. A comparação foi desativada.");
  });
  const changeConsent = (next: boolean) => run(async () => {
    if (!own?.completed_at) return;
    await persist("conclusion", answers, own.completed_at, next);
    setConsent(next);
    toast.success(next ? "Compartilhamento autorizado." : "Compartilhamento retirado. A comparação foi bloqueada.");
  });
  const erase = () => run(async () => {
    if (!couple?.userId) return;
    const { error } = await supabase.from("couple_alignment").delete().eq("user_id", couple.userId);
    if (error) throw error;
    setAnswers({}); setStep("accounts"); setConsent(false); setMode("questions");
    await invalidate();
    toast.success("Questionário e consentimento apagados. Suas finanças não foram alteradas.");
  });
  const exportData = () => {
    const blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), completed_at: own?.completed_at ?? null, share_consent: consent, answers }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "duvora-meu-alinhamento.json"; anchor.click();
    URL.revokeObjectURL(url);
  };

  if (coupleLoading || ownQuery.isLoading || (couple?.partner && comparisonQuery.isLoading)) {
    return <main className="mx-auto w-full app-w"><PageHeader eyebrow="CONEXÃO DO CASAL" title="Alinhamento" /><div className="mx-5 rounded-3xl bg-card p-6 text-center text-muted-foreground" role="status">Carregando seu espaço privado…</div></main>;
  }
  if (ownQuery.isError) {
    return <main className="mx-auto w-full app-w"><PageHeader eyebrow="CONEXÃO DO CASAL" title="Alinhamento" /><div className="mx-5 rounded-3xl bg-card p-6 text-center"><p>Não foi possível carregar suas respostas.</p><Button className="mt-4 min-h-12" onClick={() => void ownQuery.refetch()}>Tentar novamente</Button></div></main>;
  }

  const isSummary = mode === "summary" || mode === "completed";
  return (
    <main className="fixed inset-0 z-[60] h-[100dvh] w-full overflow-y-auto overscroll-contain bg-cream pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <AlignmentConstruction />
      <section className="mx-auto mt-2 w-[calc(100%-2rem)] max-w-[760px] rounded-[28px] bg-card p-5 shadow-(--shadow-float) sm:p-8">
        {isSummary ? (
          <div className="animate-fade-in">
            <div className="flex flex-col items-center text-center">
              <AlignmentAura size="lg" />
              <p className="mt-3 text-xs font-semibold tracking-wide text-brand">UM RETRATO PARA CONVERSAR</p>
              <h1 id="alignment-question" tabIndex={-1} className="mt-2 font-serif text-3xl text-foreground focus:outline-none">O próximo passo é de vocês.</h1>
              <p className="mx-auto mt-3 max-w-xl text-[15px] leading-relaxed text-muted-foreground">Não existe um único jeito certo de organizar a vida financeira a dois. Suas respostas ajudam a Aura a sugerir conversas úteis, sem dar notas ou colocar rótulos no relacionamento.</p>
            </div>
            <div className="mt-7 space-y-3">
              <h2 className="font-serif text-xl text-foreground">Pontos para conversar juntos</h2>
              {suggestions.map((suggestion) => <article key={suggestion.id} className="rounded-2xl bg-cream p-4"><h3 className="font-semibold text-foreground">{suggestion.title}</h3><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{suggestion.detail}</p></article>)}
            </div>
            <div className="mt-5 rounded-2xl border border-border p-4">
              <div className="flex items-start gap-3"><LockKeyhole className="mt-1 size-5 shrink-0 text-brand" aria-hidden="true" /><div><h2 className="font-semibold text-foreground">Você decide o que compartilhar</h2><p className="mt-1 text-sm leading-relaxed text-muted-foreground">Suas respostas individuais são privadas. A comparação só fica disponível quando os dois concluem e autorizam; saldo e renda não são compartilhados.</p></div></div>
              {mode === "summary" ? (
                <label className="mt-4 flex min-h-12 cursor-pointer items-start gap-3 rounded-xl bg-cream p-3 text-sm font-medium text-foreground">
                  <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-0.5 size-5 accent-(--color-brand)" />
                  <span>Autorizo compartilhar os temas de alinhamento com meu parceiro(a), quando ele(a) também concluir e autorizar.</span>
                </label>
              ) : (
                <label className="mt-4 flex min-h-12 cursor-pointer items-start gap-3 rounded-xl bg-cream p-3 text-sm font-medium text-foreground">
                  <input type="checkbox" checked={consent} disabled={busy} onChange={(event) => changeConsent(event.target.checked)} className="mt-0.5 size-5 accent-(--color-brand)" />
                  <span>Manter autorizado o compartilhamento. Desmarque para revogar.</span>
                </label>
              )}
            </div>

            {mode === "summary" ? (
              <Button type="button" disabled={busy} onClick={finish} className="mt-5 min-h-12 w-full rounded-2xl bg-brand text-base text-primary-foreground">Concluir questionário <Check /></Button>
            ) : (
              <div className="mt-5 grid gap-2">
                <Button asChild className="min-h-12 rounded-2xl bg-brand text-base text-primary-foreground"><Link to="/casal">{comparisonQuery.data?.available ? "Ver nosso alinhamento" : "Voltar à conexão do casal"}<ArrowRight /></Link></Button>
                {!couple?.partner && <p className="rounded-2xl bg-income-bg p-3 text-center text-sm text-income-fg">Suas respostas estão salvas. Convide seu parceiro(a) na próxima tela para, no futuro, compararem os temas de alinhamento.</p>}
                <Button type="button" variant="outline" disabled={busy} onClick={redo} className="min-h-12 rounded-2xl">Refazer minhas respostas</Button>
              </div>
            )}

            <div className="mt-6 border-t border-border pt-5">
              <h2 className="text-sm font-semibold text-foreground">Seus dados, suas escolhas</h2>
              <p className="mt-1 text-sm text-muted-foreground">Exporte uma cópia ou apague suas respostas e o consentimento. Isso não altera nenhum dado financeiro.</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button type="button" variant="outline" onClick={exportData} className="min-h-12 rounded-2xl"><Download /> Exportar</Button>
                <Confirm title="Apagar meu questionário?" description="Todas as suas respostas e seu consentimento serão apagados. Movimentações, contas, limites e objetivos continuam intactos." action="Apagar respostas" onConfirm={() => void erase()} trigger={<Button type="button" variant="outline" disabled={busy} className="min-h-12 w-full rounded-2xl border-expense-fg text-expense-fg"><Trash2 /> Apagar</Button>} />
              </div>
            </div>
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between gap-3 text-sm font-semibold text-muted-foreground"><span>Pergunta {progress.current} de {progress.total}</span><span className="text-xs text-brand">Uma conversa sem julgamentos</span></div>
            <Progress value={progress.percent} className="mt-3 h-2 bg-track [&>div]:bg-brand [&>div]:transition-all [&>div]:duration-500 motion-reduce:[&>div]:transition-none" aria-label={`Progresso: pergunta ${progress.current} de ${progress.total}`} />
            <div key={step} className="mt-6 animate-fade-in motion-reduce:animate-none">
              <h1 id="alignment-question" tabIndex={-1} className="font-serif text-[28px] leading-tight text-foreground focus:outline-none">{questionTitle(step)}</h1>
              <p className="mt-2 text-sm italic leading-relaxed text-muted-foreground">{questionReason(step)}</p>
              <div className="mt-6">
                {step === "accounts" && <OptionList label="Como dividem as despesas" value={answers.accounts} options={[{ value: "one", label: "Uma pessoa paga a maior parte" }, { value: "half", label: "Dividimos meio a meio" }, { value: "proportional", label: "Cada um contribui conforme a renda" }, { value: "undecided", label: "Ainda estamos encontrando um acordo" }]} onChange={(value) => setField("accounts", value as AlignmentAnswers["accounts"])} />}
                {step === "autonomy" && <OptionList label="Autonomia financeira" value={answers.autonomy} options={[{ value: "none", label: "Ainda não temos um valor individual" }, { value: "small", label: "Uma pequena parte para cada um" }, { value: "medium", label: "Uma parte equilibrada para cada um" }, { value: "large", label: "Uma parte maior para escolhas individuais" }]} onChange={(value) => setField("autonomy", value as AlignmentAnswers["autonomy"])} />}
                {step === "contribution" && <MultiList label="Formas de contribuir com a vida a dois" values={answers.contribution ?? []} options={[{ value: "dinheiro", label: "Dinheiro e despesas" }, { value: "tempo", label: "Tempo, presença e cuidado" }, { value: "casa", label: "Organização e tarefas da casa" }, { value: "tudo", label: "Todas essas formas" }]} onChange={(value) => setField("contribution", value.includes("tudo") ? ["tudo"] : value.filter((item) => item !== "tudo"))} />}
                {step === "unexpected" && <OptionList label="Como lidam com mudanças na renda" value={answers.unexpected} options={[{ value: "nothing", label: "Mantemos o combinado atual" }, { value: "recalculate", label: "Recalculamos conforme a nova realidade" }, { value: "worker_covers", label: "Quem está trabalhando assume mais por um tempo" }, { value: "never", label: "Ainda não conversamos sobre isso" }]} onChange={(value) => setField("unexpected", value as AlignmentAnswers["unexpected"])} />}
                {step === "home" && <OptionList label="Reconhecimento do cuidado e responsabilidades" value={answers.home} options={[{ value: "valuable", label: "Sim, o cuidado tem o mesmo valor" }, { value: "partly", label: "Reconhecemos em parte, mas podemos melhorar" }, { value: "separate", label: "Ainda não consideramos isso nos combinados" }, { value: "talk", label: "Precisamos conversar melhor sobre o assunto" }]} onChange={(value) => setField("home", value as AlignmentAnswers["home"])} />}
              </div>
            </div>
            <div className="mt-7 grid grid-cols-[1fr_1.4fr] gap-3">
              <Button type="button" variant="outline" disabled={busy} onClick={goBack} className="min-h-12 rounded-2xl"><ArrowLeft /> Voltar</Button>
              <Button type="button" disabled={busy || !canContinue(step, answers)} onClick={() => void goNext()} className="min-h-12 rounded-2xl bg-brand text-base text-primary-foreground">{busy ? "Salvando…" : "Continuar"}<ArrowRight /></Button>
            </div>
            <button type="button" disabled={busy} onClick={() => void run(async () => { await persist(step); await navigate({ to: "/casal" }); toast.success("Progresso salvo."); })} className="mt-3 min-h-12 w-full text-sm font-semibold text-muted-foreground underline decoration-border underline-offset-4">Salvar e sair</button>
            <p className="mt-2 min-h-6 text-center text-xs" role="status" aria-live="polite">{saveState === "saving" ? "A Aura está guardando sua resposta com cuidado…" : saveState === "saved" ? "✓ Resposta guardada com segurança. Obrigado por compartilhar." : saveState === "error" ? "Não conseguimos guardar agora. Sua resposta continua nesta tela; tente novamente." : "Suas respostas são privadas por padrão."}</p>
          </div>
        )}
      </section>
    </main>
  );
}

function questionTitle(step: QuestionId) {
  const titles: Record<QuestionId, string> = {
    accounts: "Como vocês dividem as despesas da vida a dois?",
    autonomy: "Quanto cada um pode usar livremente?",
    contribution: "De que formas vocês contribuem para a vida em comum?",
    unexpected: "Como vocês lidariam com uma mudança na renda?",
    home: "Como reconhecem o cuidado e as responsabilidades da casa?",
  };
  return titles[step];
}
function questionReason(step: QuestionId) {
  const reasons: Record<QuestionId, string> = {
    accounts: "Quero entender o acordo que existe hoje, sem dizer o que é certo ou errado.",
    autonomy: "Individualidade também faz parte de uma relação saudável. Cada um merece espaço para escolhas próprias.",
    contribution: "Dinheiro é uma parte da contribuição. Tempo, cuidado e organização também sustentam uma casa.",
    unexpected: "A vida muda. Conversar antes sobre possibilidades pode evitar cobranças em momentos difíceis.",
    home: "Nem todo trabalho aparece no extrato. Reconhecer responsabilidades ajuda a construir acordos mais justos.",
  };
  return reasons[step];
}
