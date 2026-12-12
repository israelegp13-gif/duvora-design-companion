import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUpRight, Check, Circle, HeartHandshake, ReceiptText, Target, Users, Wallet } from "lucide-react";
import { useAccounts, useCouple, useTransactions, firstName } from "@/lib/data";
import { useAlignment } from "@/lib/alignment-data";
import { supabase } from "@/integrations/supabase/client";

type StepProps = {
  title: string;
  description: string;
  done: boolean;
  optional?: boolean;
  icon: typeof Wallet;
  to: "/contas" | "/movimentacoes" | "/casal" | "/casal/alinhamento" | "/objetivos";
};

function Step({ title, description, done, optional, icon: Icon, to }: StepProps) {
  return (
    <Link
      to={to}
      className="group flex min-h-[68px] items-center gap-3 rounded-2xl border border-border/60 bg-card/75 px-3.5 py-3 transition-[background-color,border-color,transform] duration-200 hover:border-brand/20 hover:bg-brand/[0.04] active:scale-[0.99] motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50"
    >
      <span className={"grid size-10 shrink-0 place-items-center rounded-xl " + (done ? "bg-income-bg text-income-fg" : "bg-secondary text-brand")}>
        <Icon aria-hidden="true" className="size-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className={"text-sm font-semibold " + (done ? "text-muted-foreground line-through decoration-1" : "text-foreground")}>{title}</span>
          {optional && <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">Opcional</span>}
        </span>
        <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{description}</span>
      </span>
      <span className="grid size-7 shrink-0 place-items-center" aria-label={done ? "Concluída" : "Pendente"}>
        {done ? <Check aria-hidden="true" className="size-5 text-income-fg" strokeWidth={2.5} /> : <Circle aria-hidden="true" className="size-[19px] text-muted-foreground/50" strokeWidth={1.6} />}
      </span>
      <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground/50 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
    </Link>
  );
}

export function GettingStartedCard() {
  const { data: couple } = useCouple();
  const { data: accountsData, isPending: accountsPending, isError: accountsError } = useAccounts(couple?.coupleId);
  const { data: transactions = [], isPending: transactionsPending, isError: transactionsError } = useTransactions(couple?.coupleId);
  const { data: alignment, isPending: alignmentPending, isError: alignmentError } = useAlignment();
  const { data: goals = [], isPending: goalsPending, isError: goalsError } = useQuery({
    queryKey: ["getting-started-goals", couple?.coupleId],
    enabled: !!couple?.coupleId,
    queryFn: async () => {
      if (!couple?.coupleId) return [];
      const { data, error } = await supabase.from("goals").select("id").eq("couple_id", couple.coupleId).limit(1);
      if (error) throw error;
      return data ?? [];
    },
  });
  const [collapsed, setCollapsed] = useState(false);

  if (!couple || !accountsData) return null;
  if (accountsPending || transactionsPending || alignmentPending || goalsPending) return null;
  if (accountsError || transactionsError || alignmentError || goalsError) return null;

  const hasAccount = accountsData.accounts.some((account) => !account.archived_at);
  const hasTransaction = transactions.length > 0;
  const hasAlignment = !!alignment?.completed_at;
  const hasGoal = goals.length > 0;
  const hasPartner = !!couple.partner;
  const completed = [hasAccount, hasTransaction, hasAlignment, hasGoal, hasPartner].filter(Boolean).length;
  const essentialsComplete = hasAccount && hasTransaction && hasAlignment && hasGoal;

  return (
    <section aria-labelledby="getting-started-title" className="mx-5 mt-4 rounded-3xl border border-brand/10 bg-card p-4 shadow-(--shadow-float) sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand/10 text-brand">
            {essentialsComplete ? <Check aria-hidden="true" className="size-5" strokeWidth={2.5} /> : <span className="font-serif text-lg">✦</span>}
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-bold tracking-[1.6px] text-brand">SEU DUVORA</p>
            <h2 id="getting-started-title" className="mt-1 font-serif text-xl text-foreground">
              {essentialsComplete ? "Tudo pronto!" : "Vamos começar"}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {essentialsComplete
                ? "Sua jornada já começou. Continue cuidando dos planos e da vida financeira de vocês."
                : firstName(couple.me, "Vamos") + ", vamos preparar seu espaço financeiro para uma vida a dois mais organizada."}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          aria-expanded={!collapsed}
          aria-controls="getting-started-content"
          aria-label={collapsed ? "Expandir guia de primeiros passos" : "Recolher guia de primeiros passos"}
          title={collapsed ? "Expandir" : "Recolher"}
          className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50"
        >
          <ArrowDown aria-hidden="true" className={"size-4 transition-transform duration-200 motion-reduce:transition-none " + (collapsed ? "" : "rotate-180")} />
        </button>
      </div>

      <div id="getting-started-content" hidden={collapsed}>
        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-xs font-semibold text-foreground">{completed} de 5 etapas concluídas</p>
          <p className="text-[11px] text-muted-foreground">{essentialsComplete ? "Etapas principais concluídas" : "Leva só alguns minutos"}</p>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-track" role="progressbar" aria-label="Progresso da configuração" aria-valuemin={0} aria-valuemax={5} aria-valuenow={completed}>
          <div className="h-full rounded-full bg-brand transition-[width] duration-500 motion-reduce:transition-none" style={{ width: (completed / 5) * 100 + "%" }} />
        </div>

        <div className="mt-4 flex flex-col gap-2">
          <Step
            title="Adicionar uma conta"
            description={hasAccount ? "Sua primeira conta já está cadastrada." : "Cadastre uma conta e informe seu saldo inicial."}
            done={hasAccount}
            icon={Wallet}
            to="/contas"
          />
          <Step
            title="Registrar um lançamento"
            description={hasTransaction ? "Seu primeiro lançamento já foi registrado." : "Adicione uma receita ou despesa para acompanhar seu dinheiro."}
            done={hasTransaction}
            icon={ReceiptText}
            to="/movimentacoes"
          />
          <Step
            title="Responder questionário de casal"
            description={hasAlignment ? "Você concluiu seu perfil de expectativas." : "Reflita sobre dinheiro, prioridades e planos em conjunto."}
            done={hasAlignment}
            icon={HeartHandshake}
            to="/casal/alinhamento"
          />
          <Step
            title="Registrar um objetivo"
            description={hasGoal ? "Vocês já têm um objetivo cadastrado." : "Transforme um plano em uma meta que possam acompanhar."}
            done={hasGoal}
            icon={Target}
            to="/objetivos"
          />
          <Step
            title="Conectar seu parceiro"
            description={hasPartner ? "Vocês já estão compartilhando o ambiente financeiro." : "Convide seu parceiro para organizar as finanças em conjunto."}
            done={hasPartner}
            optional={!hasPartner}
            icon={Users}
            to="/casal"
          />
        </div>
      </div>
    </section>
  );
}
