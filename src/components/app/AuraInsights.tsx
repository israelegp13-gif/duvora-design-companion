import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, HeartHandshake, Lightbulb, Sparkles } from "lucide-react";
import { useAlignment, useAlignmentComparison } from "@/lib/alignment-data";
import { compareAlignment, THEME_LABELS } from "@/lib/alignment";
import { useCouple, useTransactions } from "@/lib/data";

type Insight = { title: string; message: string; action: string; tone?: "warm" | "notice" };

const money = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function AuraInsights() {
  const { data: couple } = useCouple();
  const { data: alignment } = useAlignment();
  const { data: comparison } = useAlignmentComparison();
  const { data: transactions = [], isLoading } = useTransactions(couple?.coupleId);
  const shared = comparison?.available && comparison.me && comparison.partner ? comparison : null;

  const insights = useMemo<Insight[]>(() => {
    const result: Insight[] = [];
    const answers = alignment?.answers;
    if (!alignment?.completed_at) {
      return [{ title: "Vamos começar pelo diálogo", message: "Quando você concluir o Alinhamento do Casal, posso transformar suas respostas em reflexões e sugestões práticas. Se ainda não estiverem conectados, você pode começar individualmente.", action: "Responder ao alinhamento" }];
    }
    if (!couple?.partner) {
      result.push({ title: "Um caminho que começa com escuta", message: "Suas respostas ajudam a organizar suas próprias expectativas. Quando seu parceiro estiver conectado e ambos autorizarem a comparação, poderemos construir insights compartilhados.", action: "Ver meu alinhamento" });
    }
    if (shared) {
      const topics = compareAlignment(shared.me!, shared.partner!).topics;
      const firstDifference = topics.find((topic) => topic.status !== "aligned");
      if (firstDifference) {
        const prompts: Record<string, string> = {
          accounts: "Conversem sobre o que significa justiça para cada um. Uma divisão proporcional à renda pode ser uma alternativa à divisão igual, mas a escolha precisa ser dos dois.",
          dates: "Combinem uma faixa de valor confortável para momentos juntos. Carinho não precisa virar obrigação financeira.",
          autonomy: "Definam um espaço de liberdade individual e um valor destinado aos objetivos comuns. Os dois podem coexistir.",
          unexpected: "Criem um plano simples para mudanças de renda ou despesas inesperadas e combinem quando ele será revisto.",
          home: "Reconheçam as diferentes formas de contribuição: dinheiro, tempo, tarefas e cuidado também fazem parte da vida em comum.",
        };
        result.push({ title: "Um assunto que merece espaço", message: `${THEME_LABELS[firstDifference.theme]}: ${prompts[firstDifference.theme]}`, action: "Abrir visão compartilhada", tone: "notice" });
      } else {
        result.push({ title: "Um ponto forte de vocês", message: "As respostas compartilhadas mostram alinhamento nos temas respondidos. Mantenham esse diálogo vivo e revisem os combinados quando a rotina mudar.", action: "Revisar combinados" });
      }
    }
    if (answers?.feeling === "anxious") {
      result.push({ title: "Conversem no ritmo certo", message: "Você indicou que assuntos financeiros podem trazer ansiedade. Experimentem conversas curtas, com pauta definida e sem tentar resolver tudo de uma vez.", action: "Preparar uma conversa" });
    } else if (answers?.feeling === "guilt") {
      result.push({ title: "Sem culpa, com clareza", message: "Comecem pelos fatos e pelas necessidades, não por cobranças. O objetivo é construir um acordo possível, não encontrar culpados.", action: "Preparar uma conversa" });
    } else if (answers?.feeling === "avoid") {
      result.push({ title: "Pequenos passos ajudam", message: "Se falar de dinheiro costuma ser desconfortável, escolham um único assunto e reservem 15 minutos para conversar com calma.", action: "Preparar uma conversa" });
    }
    if (answers?.unexpected === "never") {
      result.push({ title: "Planejem os imprevistos antes que aconteçam", message: "Ainda falta um combinado sobre mudanças de renda e despesas inesperadas. Definam como conversar, o que priorizar e quando revisar o plano.", action: "Conversar sobre imprevistos", tone: "notice" });
    }
    if (answers?.accounts === "undecided") {
      result.push({ title: "A divisão das contas pode ser construída", message: "Comparem opções como divisão igualitária, proporcional à renda ou por responsabilidades. Avaliem qual parece justa para a realidade de vocês.", action: "Definir um combinado" });
    }

    if (!isLoading) {
      const now = new Date();
      const month = now.getMonth();
      const year = now.getFullYear();
      const monthTx = transactions.filter((tx) => {
        const date = new Date(`${tx.transaction_date}T12:00:00`);
        return date.getMonth() === month && date.getFullYear() === year && tx.paid;
      });
      const expenses = monthTx.filter((tx) => tx.type === "expense").reduce((sum, tx) => sum + tx.amount_cents, 0);
      const income = monthTx.filter((tx) => tx.type === "income").reduce((sum, tx) => sum + tx.amount_cents, 0);
      if (income > 0 && expenses > income) {
        result.push({ title: "Atenção ao fluxo deste mês", message: `Até agora, os lançamentos pagos registram ${money(expenses)} em despesas e ${money(income)} em receitas. Vale revisar juntos os próximos compromissos antes de assumir novos gastos.`, action: "Revisar movimentações", tone: "notice" });
      } else if (income > 0 && expenses > 0) {
        result.push({ title: "Um olhar conjunto para o mês", message: `Os lançamentos pagos somam ${money(income)} em receitas e ${money(expenses)} em despesas neste mês. Usem esses números como ponto de partida para revisar prioridades, sem transformar diferenças em cobranças.`, action: "Revisar movimentações" });
      }
    }

    if (result.length === 0) {
      result.push({ title: "Cuidar dos combinados também é progresso", message: "Escolham um momento tranquilo para revisar o que está funcionando e o que pode melhorar. Pequenos ajustes frequentes evitam que expectativas fiquem implícitas.", action: "Revisar alinhamento" });
    }
    return result.slice(0, 3);
  }, [alignment, couple?.partner, isLoading, shared, transactions]);

  if (!alignment?.completed_at && !couple?.partner) return null;

  return (
    <section className="mx-5 mt-3 rounded-3xl border border-brand/15 bg-card p-5 shadow-(--shadow-float) lg:max-w-[880px]" aria-labelledby="aura-title">
      <div className="flex items-start gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-income-bg text-income-fg"><Sparkles className="size-6" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold tracking-[1.7px] text-brand">DUVORA · ORIENTAÇÃO</p>
          <h2 id="aura-title" className="mt-1 font-serif text-2xl text-foreground">Aura</h2>
          <p className="mt-1 text-sm text-muted-foreground">Insights para manter seus combinados claros e a conversa leve.</p>
        </div>
        <span className="rounded-full bg-income-bg px-2.5 py-1 text-[10px] font-semibold text-income-fg">Inicial</span>
      </div>
      <div className="mt-4 grid gap-3">
        {insights.map((insight) => (
          <article key={insight.title} className="rounded-2xl border border-border/70 bg-cream/60 p-4">
            <div className="flex items-center gap-2">
              {insight.tone === "notice" ? <Lightbulb className="size-4 text-brand" /> : <HeartHandshake className="size-4 text-brand" />}
              <h3 className="text-sm font-semibold text-foreground">{insight.title}</h3>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{insight.message}</p>
            <Link to={insight.action === "Revisar movimentações" ? "/movimentacoes" : "/casal/alinhamento"} className="mt-3 inline-flex min-h-9 items-center gap-1.5 text-xs font-bold text-brand">
              {insight.action}<ArrowRight className="size-3.5" />
            </Link>
          </article>
        ))}
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">A Aura oferece educação financeira e apoio à comunicação. Seus insights são sugestões, não diagnósticos psicológicos nem decisões automáticas. Dados individuais só são usados de forma compartilhada quando ambos autorizam.</p>
    </section>
  );
}
