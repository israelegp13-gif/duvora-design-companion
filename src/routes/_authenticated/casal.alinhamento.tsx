import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, Download, LockKeyhole, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AlignmentMascot } from "@/components/app/AlignmentMascot";
import { Confirm } from "@/components/app/Confirm";
import { PageHeader } from "@/components/app/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { saveAlignment, useAlignment, useAlignmentComparison } from "@/lib/alignment-data";
import {
  alignmentProfile, alignmentSuggestions, canContinue, EXPECTATION_OPTIONS, PROFILE_CONTENT,
  questionnaireProgress, questionnaireSteps, type AlignmentAnswers, type QuestionId,
} from "@/lib/alignment";
import { useCouple } from "@/lib/data";
import { maskMoney } from "@/lib/finance";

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

const digitsToCents = (value: string) => value.replace(/\D/g, "") ? Number(value.replace(/\D/g, "")) : undefined;

function AlignmentPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: couple, isLoading: coupleLoading } = useCouple();
  const ownQuery = useAlignment();
  const comparisonQuery = useAlignmentComparison();
  const own = ownQuery.data;
  const quick = !!couple?.partner && !!comparisonQuery.data?.partner_completed && !own;
  const [answers, setAnswers] = useState<AlignmentAnswers>({});
  const [step, setStep] = useState<QuestionId>("name");
  const [mode, setMode] = useState<"questions" | "summary" | "completed">("questions");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const initialized = useRef("");

  useEffect(() => {
    if (!couple?.userId || !ownQuery.isSuccess) return;

    if (initialized.current !== couple.userId) {
      initialized.current = couple.userId;
      const restored = own?.answers ?? {};
      setAnswers(quick ? { ...restored, name: restored.name ?? couple.me.name } : restored);
      setConsent(own?.share_consent ?? false);
      if (own?.completed_at) setMode("completed");
      else if (own?.current_step === "conclusion") setMode("summary");
      else {
        const available = questionnaireSteps(restored, quick);
        const saved = available.includes(own?.current_step as QuestionId) ? own!.current_step as QuestionId : available[0]!;
        setStep(saved);
        setMode("questions");
      }
      return;
    }

    // If the partner finishes while this person has not started, switch to the
    // shorter five-question path without discarding any answers held in memory.
    if (quick && !own) {
      setAnswers((current) => ({ ...current, name: current.name ?? couple.me.name }));
      setStep("accounts");
      setMode("questions");
    }
  }, [couple?.userId, couple?.me.name, own, ownQuery.isSuccess, quick]);

  useEffect(() => { document.getElementById("alignment-question")?.focus(); }, [step, mode]);

  const steps = useMemo(() => questionnaireSteps(answers, quick), [answers, quick]);
  const progress = questionnaireProgress(answers, step, quick);
  const profile = alignmentProfile(answers);
  const content = PROFILE_CONTENT[profile.id];
  const suggestions = alignmentSuggestions(answers);
  const firstName = answers.name?.trim().split(" ")[0] || couple?.me.name.split(" ")[0] || "Você";

  const setField = <K extends keyof AlignmentAnswers>(key: K, value: AlignmentAnswers[K]) => setAnswers((current) => ({ ...current, [key]: value }));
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
    setBusy(true);
    try { await action(); } catch (error) { toast.error(error instanceof Error ? error.message : "Não foi possível salvar. Tente novamente."); }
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
    await persist("name", answers, null, false);
    setStep("name"); setConsent(false); setMode("questions");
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
    setAnswers({}); setStep("name"); setConsent(false); setMode("questions");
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
      <PageHeader eyebrow="CONEXÃO DO CASAL" title="Alinhamento financeiro" />
      <section className="mx-5 -mt-5 rounded-3xl bg-card p-5 shadow-(--shadow-float) lg:mt-0 lg:max-w-[880px] lg:p-8">
        {isSummary ? (
          <div className="animate-fade-in">
            <div className="text-center">
              <div className="flex justify-center"><AlignmentMascot profile={profile.id} children={answers.children === "yes" ? answers.children_count ?? 1 : 0} /></div>
              <p className="mt-2 text-xs font-bold tracking-[2px] text-muted-foreground">SUA TENDÊNCIA, NÃO UM RÓTULO</p>
              <h1 id="alignment-question" tabIndex={-1} className="mt-2 font-serif text-3xl text-foreground focus:outline-none">{content.name}</h1>
              <p className="mt-1 font-serif text-lg text-brand">{content.short}</p>
              <p className="mx-auto mt-3 max-w-xl text-[15px] leading-relaxed text-muted-foreground">{content.description}</p>
            </div>

            <div className="mt-6 rounded-2xl bg-cream p-4">
              <h2 className="font-serif text-xl text-foreground">Possibilidades para conversar</h2>
              <p className="mt-1 text-sm text-muted-foreground">São sugestões, não mudanças já aplicadas. Qualquer configuração precisa ser combinada e confirmada por vocês.</p>
              <div className="mt-3 grid gap-3">
                {suggestions.map((suggestion) => <div key={suggestion.id} className="rounded-2xl bg-card p-4"><h3 className="font-semibold text-foreground">{suggestion.title}</h3><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{suggestion.detail}</p></div>)}
              </div>
            </div>

            <div className="mt-5 rounded-2xl border border-border p-4">
              <div className="flex items-start gap-3"><LockKeyhole className="mt-1 size-5 shrink-0 text-brand" aria-hidden="true" /><div><h2 className="font-semibold text-foreground">Você decide o que compartilhar</h2><p className="mt-1 text-sm leading-relaxed text-muted-foreground">A comparação mostra somente contas, dates, autonomia, imprevistos e casa/cuidado. Saldo, receita e demais respostas continuam privados. Os dois precisam concluir e autorizar.</p></div></div>
              {mode === "summary" ? (
                <label className="mt-4 flex min-h-12 cursor-pointer items-start gap-3 rounded-xl bg-cream p-3 text-sm font-medium text-foreground">
                  <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-0.5 size-5 accent-(--color-brand)" />
                  <span>Autorizo compartilhar esses cinco temas com meu parceiro(a) quando ele também concluir e autorizar.</span>
                </label>
              ) : (
                <label className="mt-4 flex min-h-12 cursor-pointer items-start gap-3 rounded-xl bg-cream p-3 text-sm font-medium text-foreground">
                  <input type="checkbox" checked={consent} disabled={busy} onChange={(event) => changeConsent(event.target.checked)} className="mt-0.5 size-5 accent-(--color-brand)" />
                  <span>Manter autorizado o compartilhamento dos cinco temas. Desmarque para revogar e bloquear a comparação.</span>
                </label>
              )}
            </div>

            {mode === "summary" ? (
              <Button type="button" disabled={busy} onClick={finish} className="mt-5 min-h-12 w-full rounded-2xl bg-brand text-base text-primary-foreground">Concluir questionário <Check /></Button>
            ) : (
              <div className="mt-5 grid gap-2">
                <Button asChild className="min-h-12 rounded-2xl bg-brand text-base text-primary-foreground"><Link to="/casal">{comparisonQuery.data?.available ? "Ver nosso alinhamento" : "Voltar à conexão do casal"}<ArrowRight /></Link></Button>
                {!couple?.partner && <p className="rounded-2xl bg-income-bg p-3 text-center text-sm text-income-fg">Suas respostas estão salvas. Convide seu parceiro(a) na próxima tela para, no futuro, compararem os cinco temas.</p>}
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
            <div className="flex items-center justify-between gap-3 text-sm font-semibold text-muted-foreground"><span>Pergunta {progress.current} de {progress.total}</span>{quick && <span className="rounded-full bg-income-bg px-3 py-1 text-xs text-income-fg">5 perguntas-chave</span>}</div>
            <Progress value={progress.percent} className="mt-3 h-2 bg-track [&>div]:bg-brand" aria-label={`Progresso: pergunta ${progress.current} de ${progress.total}`} />
            <div key={step} className="mt-6 animate-fade-in">
              <h1 id="alignment-question" tabIndex={-1} className="font-serif text-[28px] leading-tight text-foreground focus:outline-none">{questionTitle(step, firstName)}</h1>
              <p className="mt-2 text-sm italic leading-relaxed text-muted-foreground">{questionReason(step)}</p>
              <div className="mt-5">
                {step === "name" && <><label htmlFor="alignment-name" className="mb-2 block text-sm font-semibold">Seu nome ou apelido</label><Input id="alignment-name" autoComplete="given-name" maxLength={80} value={answers.name ?? ""} onChange={(event) => setField("name", event.target.value)} placeholder="Como podemos chamar você?" className="min-h-12 rounded-2xl px-4 text-base" /></>}
                {step === "children" && <OptionList label="Vocês têm filhos?" value={answers.children} options={[{ value: "yes", label: "Sim, temos" }, { value: "planning", label: "Ainda não, mas planejamos" }, { value: "no", label: "Não" }]} onChange={(value) => {
                  const next: AlignmentAnswers = { ...answers, children: value as NonNullable<AlignmentAnswers["children"]> };
                  if (value !== "yes") { delete next.children_count; delete next.child_phases; delete next.child_expenses; }
                  setAnswers(next);
                }} />}
                {step === "children_details" && <div className="grid gap-6">
                  <section><h2 className="mb-3 font-semibold">Quantos filhos vocês têm?</h2><OptionList label="Quantidade de filhos" value={answers.children_count?.toString()} options={[{ value: "1", label: "1" }, { value: "2", label: "2" }, { value: "3", label: "3" }, { value: "4", label: "4 ou mais" }]} onChange={(value) => setField("children_count", Number(value) as 1 | 2 | 3 | 4)} /></section>
                  <section><h2 className="mb-3 font-semibold">Em quais fases eles estão?</h2><MultiList label="Fases dos filhos" values={answers.child_phases ?? []} options={[{ value: "bebe", label: "Bebê · 0 a 2" }, { value: "pre_escola", label: "Pré-escola · 3 a 6" }, { value: "escola", label: "Escola · 7 a 12" }, { value: "adolescente", label: "Adolescente · 13+" }]} onChange={(value) => setField("child_phases", value)} /></section>
                  <section><h2 className="mb-3 font-semibold">Quem cuida das despesas dos filhos?</h2><OptionList label="Despesas dos filhos" value={answers.child_expenses} options={[{ value: "me", label: "Eu" }, { value: "partner", label: "Meu parceiro(a)" }, { value: "split", label: "Dividimos" }, { value: "undefined", label: "Ainda não definimos" }]} onChange={(value) => setField("child_expenses", value as AlignmentAnswers["child_expenses"])} /></section>
                </div>}
                {step === "accounts" && <OptionList label="Como dividem as contas" value={answers.accounts} options={[{ value: "one", label: "Um paga a maior parte" }, { value: "half", label: "Meio a meio" }, { value: "proportional", label: "Proporcional à renda" }, { value: "undecided", label: "Ainda não combinamos" }]} onChange={(value) => setField("accounts", value as AlignmentAnswers["accounts"])} />}
                {step === "dates" && <OptionList label="Quem paga dates e presentes" value={answers.dates} options={[{ value: "me", label: "Eu" }, { value: "partner", label: "Meu parceiro(a)" }, { value: "split", label: "Dividimos" }, { value: "depends", label: "Depende da ocasião ou da renda" }]} onChange={(value) => setField("dates", value as AlignmentAnswers["dates"])} />}
                {step === "autonomy" && <OptionList label="Dinheiro só seu" value={answers.autonomy} options={[{ value: "none", label: "Nada separado" }, { value: "small", label: "Parte pequena · até 5%" }, { value: "medium", label: "Parte média · 10% a 15%" }, { value: "large", label: "Bastante · 20% ou mais" }]} onChange={(value) => setField("autonomy", value as AlignmentAnswers["autonomy"])} />}
                {step === "feeling" && <OptionList label="Sentimento ao falar de dinheiro" value={answers.feeling} options={[{ value: "calm", label: "Tranquilidade" }, { value: "anxious", label: "Ansiedade" }, { value: "guilt", label: "Culpa ou cobrança" }, { value: "avoid", label: "Prefiro evitar" }]} onChange={(value) => setField("feeling", value as AlignmentAnswers["feeling"])} />}
                {step === "contribution" && <MultiList label="Formas de contribuir com o casal" values={answers.contribution ?? []} options={[{ value: "dinheiro", label: "Dinheiro" }, { value: "tempo", label: "Tempo e cuidado" }, { value: "casa", label: "Organização da casa" }, { value: "tudo", label: "Tudo isso" }]} onChange={(value) => {
                  const wasAll = answers.contribution?.includes("tudo") ?? false;
                  if (value.includes("tudo") && !wasAll) setField("contribution", ["tudo"]);
                  else setField("contribution", value.filter((item) => item !== "tudo"));
                }} />}
                {step === "expectations" && <div className="grid gap-6"><section><h2 className="mb-3 font-semibold">Eu sinto que devo</h2><MultiList label="Eu sinto que devo" values={answers.owe ?? []} options={EXPECTATION_OPTIONS} onChange={(value) => setField("owe", value)} /></section><section><h2 className="mb-3 font-semibold">Eu espero receber</h2><MultiList label="Eu espero receber" values={answers.expect ?? []} options={EXPECTATION_OPTIONS} onChange={(value) => setField("expect", value)} /></section></div>}
                {step === "unexpected" && <OptionList label="Se um de vocês parar de trabalhar" value={answers.unexpected} options={[{ value: "nothing", label: "Nada muda" }, { value: "recalculate", label: "Recalculamos pela renda" }, { value: "worker_covers", label: "Quem trabalha banca mais" }, { value: "never", label: "Nunca falamos disso" }]} onChange={(value) => setField("unexpected", value as AlignmentAnswers["unexpected"])} />}
                {step === "home" && <div><OptionList label="Trabalho doméstico como contribuição" value={answers.home} options={[{ value: "valuable", label: "Sim, tem muito valor" }, { value: "partly", label: "Em parte" }, { value: "separate", label: "Não, cada um cuida do seu" }, { value: "talk", label: "Quero conversar sobre isso" }]} onChange={(value) => setField("home", value as AlignmentAnswers["home"])} /><label htmlFor="home-note" className="mb-2 mt-5 block text-sm font-semibold">Quer acrescentar algo? <span className="font-normal text-muted-foreground">(opcional)</span></label><Textarea id="home-note" maxLength={500} value={answers.home_note ?? ""} onChange={(event) => setField("home_note", event.target.value)} className="min-h-24 rounded-2xl" placeholder="Escreva somente se quiser." /><p className="mt-1 text-right text-xs text-muted-foreground">{(answers.home_note ?? "").length}/500</p></div>}
                {step === "finances" && <div className="grid gap-4">
                  <p className="rounded-2xl bg-cream p-4 text-sm leading-relaxed text-muted-foreground">Esses dados opcionais ajudam você a refletir sobre sua realidade. Eles ficam privados, não entram na comparação e não alteram suas contas ou movimentações no Duvora.</p>
                  <div><label htmlFor="alignment-balance" className="mb-2 block text-sm font-semibold">Saldo atual da conta (opcional)</label><div className="flex items-center rounded-2xl border border-input px-4"><span className="text-muted-foreground">R$</span><Input id="alignment-balance" inputMode="numeric" autoComplete="off" value={answers.balance_cents === undefined ? "" : maskMoney(String(answers.balance_cents))} onChange={(event) => setField("balance_cents", digitsToCents(event.target.value))} className="min-h-12 border-0 text-base shadow-none" placeholder="0,00" /></div></div>
                  <div><label htmlFor="alignment-income" className="mb-2 block text-sm font-semibold">Receita fixa mensal (opcional)</label><div className="flex items-center rounded-2xl border border-input px-4"><span className="text-muted-foreground">R$</span><Input id="alignment-income" inputMode="numeric" autoComplete="off" value={answers.income_cents === undefined ? "" : maskMoney(String(answers.income_cents))} onChange={(event) => setField("income_cents", digitsToCents(event.target.value))} className="min-h-12 border-0 text-base shadow-none" placeholder="0,00" /></div></div>
                  <div><label htmlFor="alignment-pay-day" className="mb-2 block text-sm font-semibold">Dia de recebimento (opcional)</label><Input id="alignment-pay-day" type="number" inputMode="numeric" min={1} max={31} value={answers.pay_day ?? ""} onChange={(event) => setField("pay_day", event.target.value ? Number(event.target.value) : undefined)} className="min-h-12 rounded-2xl text-base" placeholder="Entre 1 e 31" /></div>
                  <Button type="button" variant="ghost" disabled={busy} onClick={() => { const next = { ...answers, finances_skipped: true }; delete next.balance_cents; delete next.income_cents; delete next.pay_day; setAnswers(next); void goNext(next); }} className="min-h-12">Pular por agora</Button>
                </div>}
              </div>
            </div>
            <div className="mt-7 grid grid-cols-[1fr_1.4fr] gap-3">
              <Button type="button" variant="outline" disabled={busy} onClick={goBack} className="min-h-12 rounded-2xl"><ArrowLeft /> Voltar</Button>
              <Button type="button" disabled={busy || !canContinue(step, answers)} onClick={() => void goNext()} className="min-h-12 rounded-2xl bg-brand text-base text-primary-foreground">{busy ? "Salvando…" : "Continuar"}<ArrowRight /></Button>
            </div>
            <button type="button" disabled={busy} onClick={() => void run(async () => { await persist(step); await navigate({ to: "/casal" }); toast.success("Progresso salvo."); })} className="mt-3 min-h-12 w-full text-sm font-semibold text-muted-foreground underline decoration-border underline-offset-4">Salvar e sair</button>
            <p className="mt-2 flex items-center justify-center gap-2 text-center text-xs text-muted-foreground"><LockKeyhole className="size-4" /> Suas respostas são privadas por padrão.</p>
          </div>
        )}
      </section>
    </main>
  );
}

function questionTitle(step: QuestionId, name: string) {
  const titles: Record<QuestionId, string> = {
    name: "Como você gostaria de ser chamado(a)?",
    children: `${name}, vocês têm filhos?`,
    children_details: "Qual é o momento dos filhos de vocês?",
    accounts: `${name}, como vocês dividem as contas hoje?`,
    dates: "E nos dates e presentes, quem costuma pagar?",
    autonomy: "Quanto do dinheiro fica só para você?",
    feeling: "Como você se sente ao falar de dinheiro?",
    contribution: "Como você sente que contribui com o casal?",
    expectations: "O que você sente que deve ao outro, e o que espera receber?",
    unexpected: "Se um de vocês parar de trabalhar, o que muda?",
    home: "O trabalho doméstico conta como contribuição?",
    finances: "Quer registrar seu ponto de partida?",
  };
  return titles[step];
}

function questionReason(step: QuestionId) {
  const reasons: Record<QuestionId, string> = {
    name: "Para deixar esta conversa mais próxima e pessoal.",
    children: "Para entender o momento de vocês, sem supor prioridades.",
    children_details: "Para reconhecer necessidades diferentes em cada fase, sem comparar famílias.",
    accounts: "Para compreender o combinado atual, sem definir o que seria certo ou errado.",
    dates: "Para separar gestos de carinho de expectativas silenciosas.",
    autonomy: "Para dar espaço tanto à individualidade quanto aos planos em comum.",
    feeling: "Para respeitar seu ritmo e o tom que deixa a conversa mais confortável.",
    contribution: "Para reconhecer que dinheiro, tempo e cuidado podem ter valor.",
    expectations: "Para transformar expectativas em conversas claras, sem cobrança ou culpa.",
    unexpected: "Para imaginar possibilidades com serenidade, sem prever ou julgar escolhas.",
    home: "Para dar visibilidade ao cuidado que nem sempre aparece nos números.",
    finances: "Para contextualizar suas respostas; você pode pular sem perder nada do questionário.",
  };
  return reasons[step];
}
