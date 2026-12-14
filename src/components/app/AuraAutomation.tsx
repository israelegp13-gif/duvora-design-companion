import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAlignment, useAlignmentComparison } from "@/lib/alignment-data";
import { compareAlignment, THEME_LABELS } from "@/lib/alignment";
import { supabase } from "@/integrations/supabase/client";
import { useCouple } from "@/lib/data";

type AuraEvent = {
  key: string;
  audience: "couple" | "individual";
  title: string;
  message: string;
  topic: string;
  prompts: string[];
  context?: Record<string, string | number | boolean>;
};

const monthKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

const money = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const SHARED_PROMPTS = [
  "O que chamou sua atenção nesse assunto e por quê?",
  "Como essa situação aparece na rotina de cada um?",
  "O que você gostaria que seu parceiro compreendesse sobre sua perspectiva?",
  "Que necessidade ou prioridade vocês têm em comum?",
  "Qual alternativa parece justa e possível para os dois neste momento?",
  "Que pequeno combinado vocês podem experimentar e quando vão revisá-lo?",
];

const TOPIC_PROMPTS: Record<string, string[]> = {
  accounts: [
    "O que significa uma divisão justa das contas para você?",
    "Quais responsabilidades financeiras cada um já assume hoje?",
    "O que você gostaria de entender sobre a realidade do seu parceiro?",
    "Que critérios poderiam trazer mais equilíbrio sem comparar esforços?",
    "Quais alternativas vocês gostariam de considerar juntos?",
    "Qual regra simples vocês podem testar no próximo mês?",
  ],
  dates: [
    "O que torna um momento a dois especial para você?",
    "Como os gastos com lazer e presentes aparecem na rotina de vocês?",
    "Existe alguma expectativa que ainda não foi conversada?",
    "Que experiências têm valor para os dois, mesmo com pouco gasto?",
    "Como equilibrar vontade, orçamento e espontaneidade?",
    "Qual combinado leve vocês querem experimentar?",
  ],
  autonomy: [
    "O que liberdade financeira individual significa para você?",
    "Em quais situações é importante decidir sem precisar justificar cada gasto?",
    "Quais decisões precisam ser compartilhadas para proteger os planos do casal?",
    "Que limites dariam segurança sem tirar a autonomia?",
    "Como reservar espaço para objetivos individuais e comuns?",
    "Qual valor ou regra vocês podem testar e revisar?",
  ],
  unexpected: [
    "O que mais preocupa você quando surge uma despesa inesperada?",
    "Como vocês costumam reagir quando a renda ou os gastos mudam?",
    "O que cada um precisa para se sentir seguro nessas situações?",
    "Quais despesas ou mudanças merecem prioridade?",
    "Que plano simples reduziria a pressão quando algo acontecer?",
    "Qual será o primeiro passo e quando vocês vão revisar o plano?",
  ],
  home: [
    "Quais formas de cuidado e contribuição são importantes para você?",
    "Como dinheiro, tempo e tarefas estão distribuídos hoje?",
    "Existe algum esforço que você sente que passa despercebido?",
    "O que seria uma divisão mais clara e respeitosa?",
    "Como reconhecer contribuições diferentes sem transformar tudo em cobrança?",
    "Qual pequeno ajuste vocês podem combinar nesta semana?",
  ],
};

export function AuraAutomation() {
  const queryClient = useQueryClient();
  const { data: couple } = useCouple();
  const { data: alignment, isLoading: alignmentLoading } = useAlignment();
  const { data: comparison, isLoading: comparisonLoading } = useAlignmentComparison();
  const now = new Date();
  const period = monthKey();
  const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  const monthEndDate = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const monthEnd = `${monthEndDate.getFullYear()}-${String(monthEndDate.getMonth() + 1).padStart(2, "0")}-${String(monthEndDate.getDate()).padStart(2, "0")}`;
  const { data: monthTransactions = [], isLoading: transactionsLoading } = useQuery({
    queryKey: ["aura-finance-snapshot", couple?.coupleId ?? "", period],
    enabled: !!couple?.coupleId,
    staleTime: 60_000,
    queryFn: async () => {
      if (!couple?.coupleId) return [];
      const rows: { amount_cents: number; type: string }[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase.from("transactions")
          .select("amount_cents,type")
          .eq("couple_id", couple.coupleId)
          .eq("paid", true)
          .gte("transaction_date", monthStart)
          .lte("transaction_date", monthEnd)
          .range(from, from + 999);
        if (error) throw error;
        rows.push(...(data ?? []));
        if (!data || data.length < 1000) break;
      }
      return rows;
    },
  });
  const submitted = useRef(new Set<string>());

  useEffect(() => {
    if (!couple || alignmentLoading || comparisonLoading || transactionsLoading) return;

    const events: AuraEvent[] = [];

    // Personal reflections use only the signed-in user's private alignment answers.
    const feeling = alignment?.completed_at ? alignment.answers?.feeling : undefined;
    if (feeling && ["anxious", "guilt", "avoid"].includes(feeling)) {
      const personalPrompts = feeling === "anxious"
        ? ["O que costuma deixar uma conversa sobre dinheiro mais difícil para você?", "O que ajudaria você a se sentir seguro(a) para falar sobre isso?", "Qual parte do assunto pode ser conversada primeiro, sem tentar resolver tudo?", "Que limite ou pausa ajudaria a manter o diálogo respeitoso?", "Qual pequeno passo você gostaria de experimentar?"]
        : feeling === "guilt"
          ? ["Em quais momentos você sente que aparece culpa em uma conversa financeira?", "Quais fatos precisam ser separados de julgamentos?", "O que você gostaria de conseguir expressar sem se diminuir?", "Que tipo de escuta ajudaria você a falar com mais clareza?", "Qual frase ou pedido respeitoso você pode levar para uma próxima conversa?"]
          : ["Qual assunto financeiro você costuma adiar?", "O que torna esse assunto desconfortável neste momento?", "O que você gostaria que a outra pessoa soubesse antes de conversar?", "Qual seria uma primeira pergunta simples e sem cobrança?", "Quando e como você poderia iniciar esse diálogo com tranquilidade?"];
      events.push({
        key: `private:${couple.userId}:reflection:${feeling}:${period}`,
        audience: "individual",
        title: "Um momento para se escutar",
        message: "A Aura preparou uma reflexão privada para ajudar você a organizar seus pensamentos antes de uma conversa importante.",
        topic: "Preparação individual",
        prompts: personalPrompts,
      });
    }

    // Shared alignment is considered only when the database confirms both partners consented.
    if (comparison?.available && comparison.me && comparison.partner) {
      const topic = compareAlignment(comparison.me, comparison.partner).topics.find((item) => item.status !== "aligned");
      if (topic) {
        const label = THEME_LABELS[topic.theme];
        events.push({
          key: `shared:alignment:${topic.theme}:${period}`,
          audience: "couple",
          title: "Um assunto merece espaço na conversa",
          message: `A visão compartilhada de vocês aponta um tema para conversar: ${label.toLocaleLowerCase("pt-BR")}. A Aura preparou um roteiro neutro para que os dois possam se escutar.`,
          topic: label,
          prompts: TOPIC_PROMPTS[topic.theme] ?? SHARED_PROMPTS,
          context: { theme: topic.theme, period },
        });
      }
    }

    // Financial alert uses only paid movements in the current month and is shared with the couple.
    const income = monthTransactions.filter((tx) => tx.type === "income").reduce((sum, tx) => sum + tx.amount_cents, 0);
    const expenses = monthTransactions.filter((tx) => tx.type === "expense").reduce((sum, tx) => sum + tx.amount_cents, 0);
    if (income > 0 && expenses > income && !!couple.partner) {
      events.push({
        key: `shared:cashflow:${period}`,
        audience: "couple",
        title: "Um olhar conjunto para o orçamento",
        message: `Os lançamentos pagos deste mês registram ${money(expenses)} em despesas e ${money(income)} em receitas. Vale revisar as prioridades juntos, sem procurar culpados.`,
        topic: "Organização financeira do mês",
        prompts: [
          "Como cada um está se sentindo ao olhar para o orçamento deste mês?",
          "Quais despesas foram necessárias e quais podem ser revistas?",
          "Existe algum compromisso futuro que merece atenção?",
          "O que cada um considera prioridade neste momento?",
          "Que ajuste seria realista sem comprometer necessidades importantes?",
          "Qual decisão vocês vão testar e em que data vão revisar o resultado?",
        ],
        context: { period, income_cents: income, expenses_cents: expenses },
      });
    }

    for (const event of events) {
      if (submitted.current.has(event.key)) continue;
      submitted.current.add(event.key);
      void supabase.rpc("create_aura_conversation", {
        p_trigger_key: event.key,
        p_audience: event.audience,
        p_title: event.title,
        p_message: event.message,
        p_topic: event.topic,
        p_prompts: event.prompts,
        p_context: event.context ?? {},
      }).then(({ error }) => {
        if (error) {
          submitted.current.delete(event.key);
          console.error("[DUVORA] Aura conversation creation failed:", error.message);
        } else {
          void queryClient.invalidateQueries({ queryKey: ["notif"] });
          void queryClient.invalidateQueries({ queryKey: ["aura-conversation-history"] });
        }
      });
    }
  }, [alignment, alignmentLoading, comparison, comparisonLoading, couple, monthTransactions, queryClient, transactionsLoading]);

  return null;
}
