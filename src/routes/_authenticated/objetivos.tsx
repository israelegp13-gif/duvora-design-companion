import { createFileRoute } from "@tanstack/react-router";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { CalendarDays, CarFront, Check, CircleDollarSign, House, Plane, Plus, ShieldCheck, Sparkles, Target, Trash2, Wallet } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { firstName, keys, useAccounts, useCouple, useGoalContributions, useTransactions } from "@/lib/data";
import { accountBalance, addDays, addMonths, brl, contributionTotals, crossedMilestone, goalPlan, maskMoney, monthsUntilDate, parseMoney, todayISO } from "@/lib/finance";
import { GoalsDreamAnimation } from "@/components/app/GoalsDreamAnimation";
import { DreamVault } from "@/components/app/DreamVault";
import { PersonAvatar } from "@/components/app/Avatar";

export const Route = createFileRoute("/_authenticated/objetivos")({
  validateSearch: (search: Record<string, unknown>) => ({
    ...(search["novo"] === true || search["novo"] === "true" ? { novo: true as const } : {}),
    ...(typeof search["ideia"] === "string" ? { ideia: search["ideia"].slice(0, 80) } : {}),
    ...(["plane", "home", "car", "wallet", "shield", "sparkles", "target"].includes(String(search["icone"])) ? { icone: search["icone"] as IconName } : {}),
  }),
  head: () => ({ meta: [{ title: "Objetivos — Duvora" }, { name: "description", content: "Transforme os sonhos do casal em planos possíveis." }, { property: "og:title", content: "Objetivos — Duvora" }, { property: "og:description", content: "Transforme os sonhos do casal em planos possíveis." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: GoalsPage,
});

type Scope = "couple" | "individual";
type GoalRow = {
  id: string; couple_id: string; created_by: string; owner_id: string | null; scope: Scope;
  name: string; target_cents: number; current_cents: number; icon: string;
  target_date: string | null; completed_at: string | null; created_at: string; updated_at: string;
};
type IconName = "plane" | "home" | "car" | "wallet" | "shield" | "sparkles" | "target";
const ICONS: { name: IconName; label: string; Icon: LucideIcon }[] = [
  { name: "plane", label: "Viagem", Icon: Plane },
  { name: "home", label: "Casa", Icon: House },
  { name: "car", label: "Carro", Icon: CarFront },
  { name: "wallet", label: "Finanças", Icon: Wallet },
  { name: "shield", label: "Reserva", Icon: ShieldCheck },
  { name: "sparkles", label: "Sonho", Icon: Sparkles },
  { name: "target", label: "Meta", Icon: Target },
];
const IDEAS: { label: string; icon: IconName }[] = [
  { label: "Quitar uma dívida", icon: "wallet" },
  { label: "Meus primeiros 10 mil", icon: "target" },
  { label: "Reserva de emergência", icon: "shield" },
  { label: "Carro", icon: "car" },
  { label: "Viagem", icon: "plane" },
  { label: "Casa própria", icon: "home" },
  { label: "Outro", icon: "sparkles" },
];
const MONTHS: { label: string; value: number | null }[] = [
  { label: "Sem prazo", value: null }, { label: "6 meses", value: 6 }, { label: "1 ano", value: 12 },
  { label: "2 anos", value: 24 }, { label: "5 anos", value: 60 },
];

function readMoney(value: string): number | null {
  if (!value.trim()) return 0;
  return parseMoney(value);
}
function monthsUntil(target: string) {
  return monthsUntilDate(target, todayISO());
}
function dateDisplay(iso: string) {
  return new Date(iso + "T12:00:00").toLocaleDateString("pt-BR", { month: "short", year: "numeric" }).replace(".", "");
}
function effort(target: number, current: number, date: string | null, partners = 2) {
  const remaining = Math.max(0, target - current);
  if (remaining === 0) return "Objetivo concluído";
  if (!date) return "Defina um prazo para calcular quanto guardar por semana";
  const plan = goalPlan(target, current, date, todayISO(), partners);
  if (!plan) return "O prazo já passou — ajuste a data para recalcular o plano";
  const each = partners > 1 ? " (" + brl(plan.perWeekEach) + " de cada um)" : "";
  return "Guardar " + brl(plan.perWeek) + "/semana" + each + " ou " + brl(plan.perMonth) + "/mês até " + dateDisplay(date);
}
function quickDate(months: number) { return addMonths(todayISO(), months); }

function GoalsPage() {
  const { data: couple } = useCouple();
  const qc = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const { novo, ideia, icone } = Route.useSearch();
  useEffect(() => { if (novo) setCreateOpen(true); }, [novo]);
  const [contributeGoal, setContributeGoal] = useState<GoalRow | null>(null);
  const [editGoal, setEditGoal] = useState<GoalRow | null>(null);
  const [deleteGoal, setDeleteGoal] = useState<GoalRow | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [filter, setFilter] = useState<"all" | Scope>("all");
  const [celebratingGoalId, setCelebratingGoalId] = useState<string | null>(null);
  const [historyGoalId, setHistoryGoalId] = useState<string | null>(null);
  const { data: contributions = [] } = useGoalContributions(couple?.coupleId);
  const { data: accountData } = useAccounts(couple?.coupleId);
  const { data: transactions = [] } = useTransactions(couple?.coupleId);
  const activeAccounts = (accountData?.accounts ?? []).filter((account) => !account.archived_at).map((account) => ({
    id: account.id,
    label: [account.bank, account.name, account.owner_id === couple?.userId ? "Minha conta" : account.owner_id ? "Conta do parceiro" : "Compartilhada"].filter(Boolean).join(" · "),
    balance: accountBalance(account, transactions, accountData?.adjustments ?? [], accountData?.transfers ?? [], todayISO(), accountData?.statements ?? [], accountData?.contributions ?? []),
  }));

  const { data: goals = [], isLoading, isError } = useQuery({
    queryKey: ["goals", couple?.coupleId],
    enabled: !!couple?.coupleId,
    queryFn: async () => {
      if (!couple?.coupleId) return [] as GoalRow[];
      const { data, error } = await supabase.from("goals").select("*").eq("couple_id", couple.coupleId).order("completed_at", { ascending: true, nullsFirst: true }).order("created_at", { ascending: false });
      if (error) throw error;
      return data as GoalRow[];
    },
  });

  const createGoal = useMutation({
    mutationFn: async (values: { name: string; target: number; current: number; icon: IconName; scope: Scope; date: string | null; accountId: string | null }) => {
      if (!couple) throw new Error("Não encontramos seu casal.");
      const { data, error } = await supabase.rpc("create_goal_with_initial_contribution", {
        p_name: values.name.trim(),
        p_target_cents: values.target,
        p_current_cents: values.current,
        p_icon: values.icon,
        p_scope: values.scope,
        ...(values.date ? { p_target_date: values.date } : {}),
        ...(values.current > 0 && values.accountId ? { p_account_id: values.accountId } : {}),
      });
      if (error) throw error;
      const created = (Array.isArray(data) ? data[0] : data) as GoalRow;
      return { complete: created.current_cents >= created.target_cents, name: created.name };
    },
    onSuccess: async ({ complete, name }) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: keys.goals(couple?.coupleId ?? "") }),
        qc.invalidateQueries({ queryKey: keys.goalContributions(couple?.coupleId ?? "") }),
        qc.invalidateQueries({ queryKey: ["accounts", couple?.coupleId] }),
      ]);
      setCreateOpen(false);
      toast.success(complete ? "Sonho realizado! 🎉" : "Objetivo criado", { description: complete ? name + " já está completo." : "Cada passo deixa esse plano mais perto." });
    },
    onError: (error) => toast.error("Não foi possível criar o objetivo", { description: error.message }),
  });

  const removeGoal = useMutation({
    mutationFn: async (goal: GoalRow) => {
      if (!couple?.coupleId) throw new Error("Não encontramos seu casal. Atualize a página e tente novamente.");
      const { data, error } = await supabase
        .from("goals")
        .delete()
        .eq("id", goal.id)
        .eq("couple_id", couple.coupleId)
        .select("id")
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("O banco não autorizou a exclusão. Atualize a página; se continuar, confirme se a migration de permissões foi executada no Supabase.");
      return goal;
    },
    onSuccess: async (goal) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: keys.goals(couple?.coupleId ?? "") }),
        qc.invalidateQueries({ queryKey: keys.goalContributions(couple?.coupleId ?? "") }),
        // Deleting a goal cascades its contribution records; account balances
        // are derived from those records, so refresh them to reflect the refund.
        qc.invalidateQueries({ queryKey: ["accounts", couple?.coupleId] }),
      ]);
      setDeleteGoal(null);
      setDeleteConfirmation("");
      toast.success("Objetivo excluído", { description: "Os valores reservados em contas bancárias foram devolvidos aos respectivos saldos." });
    },
    onError: (error) => toast.error("Não foi possível excluir o objetivo", { description: error.message }),
  });

  const updateGoal = useMutation({
    mutationFn: async (values: { goal: GoalRow; name: string; target: number; icon: IconName; scope: Scope; date: string | null }) => {
      if (!couple?.coupleId) throw new Error("Não encontramos seu casal.");
      if (values.target < values.goal.current_cents) {
        throw new Error("O valor da meta não pode ser menor que o total já guardado.");
      }
      const { data, error } = await supabase
        .from("goals")
        .update({
          name: values.name.trim(),
          target_cents: values.target,
          icon: values.icon,
          scope: values.scope,
          owner_id: values.scope === "couple" ? null : values.goal.created_by,
          target_date: values.date,
        })
        .eq("id", values.goal.id)
        .eq("couple_id", couple.coupleId)
        .select("*")
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Não foi possível salvar. Verifique suas permissões e tente novamente.");
      return data as GoalRow;
    },
    onSuccess: async (goal) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: keys.goals(couple?.coupleId ?? "") }),
        qc.invalidateQueries({ queryKey: keys.goalContributions(couple?.coupleId ?? "") }),
      ]);
      setEditGoal(null);
      toast.success("Objetivo atualizado", { description: goal.name + " foi atualizado com sucesso." });
    },
    onError: (error) => toast.error("Não foi possível editar o objetivo", { description: error.message }),
  });

  const contribute = useMutation({
    mutationFn: async (values: { goal: GoalRow; amount: number; note: string; date: string; accountId: string }) => {
      const { data, error } = await supabase.rpc("contribute_to_goal", {
        p_goal_id: values.goal.id, p_account_id: values.accountId, p_amount_cents: values.amount,
        p_contribution_date: values.date, ...(values.note ? { p_note: values.note } : {}),
      });
      if (error) throw error;
      return { before: values.goal, after: (Array.isArray(data) ? data[0] : data) as GoalRow };
    },
    onSuccess: async ({ before, after }) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: keys.goals(couple?.coupleId ?? "") }),
        qc.invalidateQueries({ queryKey: keys.goalContributions(couple?.coupleId ?? "") }),
        qc.invalidateQueries({ queryKey: ["accounts", couple?.coupleId] }),
      ]);
      setContributeGoal(null);
      setCelebratingGoalId(after.id);
      window.setTimeout(() => setCelebratingGoalId(null), 1600);
      const milestone = crossedMilestone(
        Math.round(before.current_cents / before.target_cents * 100),
        Math.round(after.current_cents / after.target_cents * 100),
      );
      if (!before.completed_at && after.completed_at) {
        toast.success("Sonho realizado! 🎉", { description: before.name + " chegou à meta. Cofre completo!" });
      } else if (milestone) {
        toast.success("Medalha de " + milestone + "%! 🏅", { description: before.name + " passou de " + milestone + "% do caminho." });
      } else {
        toast.success("Aporte guardado", { description: "Uma barra a mais no cofre de " + before.name + "." });
      }
    },
    onError: (error) => toast.error("Não foi possível registrar o aporte", { description: error.message }),
  });

  const knownContributions = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!couple) return;
    if (knownContributions.current === null) {
      knownContributions.current = new Set(contributions.map((c) => c.id));
      return;
    }
    for (const contribution of contributions) {
      if (knownContributions.current.has(contribution.id)) continue;
      knownContributions.current.add(contribution.id);
      if (contribution.user_id !== couple.userId) {
        const goal = goals.find((g) => g.id === contribution.goal_id);
        toast.success(firstName(couple.partner, "Seu parceiro") + " guardou " + brl(contribution.amount_cents) + " no cofre", {
          description: goal ? goal.name + " ficou mais perto. 💚" : "Um sonho de vocês ficou mais perto. 💚",
        });
        setCelebratingGoalId(contribution.goal_id);
        window.setTimeout(() => setCelebratingGoalId(null), 1600);
      }
    }
  }, [contributions, couple, goals]);

  const filtered = goals.filter((goal) => filter === "all" || goal.scope === filter);

  return (
    <main className="mx-auto w-full app-w pb-24">
      <header className="relative overflow-hidden rounded-b-[32px] bg-brand px-5 pt-6 pb-10 text-primary-foreground sm:px-6 sm:pt-7 sm:pb-12 lg:rounded-none lg:bg-transparent lg:px-5 lg:pt-10 lg:pb-6 lg:text-foreground">
        <div aria-hidden="true" className="pointer-events-none absolute -right-9 -top-8 size-40 rounded-full border border-white/10 lg:hidden" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-2 top-9 size-24 rounded-full border border-white/10 lg:hidden" />
        <span className="text-xs font-semibold tracking-[3px] text-brand-soft lg:text-brand">SONHOS DO CASAL</span>
        <h1 className="mt-2 font-serif text-2xl sm:text-3xl lg:font-sans lg:text-[32px] lg:font-medium">Objetivos</h1>
        <p className="mt-1 max-w-xs text-sm leading-relaxed text-brand-soft lg:text-muted-foreground">Planos que vocês constroem juntos.</p>
        <div className="mt-4 flex min-w-0 items-center gap-2 rounded-2xl bg-white/10 px-3 py-2 text-sm text-primary-foreground lg:inline-flex lg:bg-brand/10 lg:text-brand">
          <Target aria-hidden="true" className="size-4 text-brand-mint" />
          <span className="min-w-0 break-words text-xs leading-snug sm:text-sm">{goals.filter((goal) => goal.current_cents < goal.target_cents).length} {goals.filter((goal) => goal.current_cents < goal.target_cents).length === 1 ? "objetivo no caminho" : "objetivos no caminho"}</span>
        </div>
      </header>

      <div className="-mt-4 px-5 lg:mt-0 lg:max-w-md">
        <div role="group" aria-label="Filtrar objetivos" className="flex w-full rounded-2xl bg-card p-1 shadow-(--shadow-float)">
          {([["all", "Todos"], ["couple", "Casal"], ["individual", "Só eu"]] as ["all" | Scope, string][]).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} className={"min-h-10 min-w-0 flex-1 rounded-xl px-2 text-xs font-semibold focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40 transition-transform duration-150 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 " + (filter === value ? "bg-brand text-primary-foreground" : "text-muted-foreground")}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <p className="px-5 py-10 text-center text-sm text-muted-foreground">Carregando objetivos...</p>
      ) : isError ? (
        <p role="alert" className="mx-5 mt-5 rounded-2xl bg-expense-bg p-4 text-sm text-expense-fg">Não foi possível carregar os objetivos. Tente novamente.</p>
      ) : filtered.length === 0 ? (
        <section className="mx-5 mt-5 flex flex-col items-center rounded-3xl bg-card px-5 py-8 text-center shadow-(--shadow-soft)">
          {!goals.length && <GoalsDreamAnimation />}
          <span className="flex size-14 items-center justify-center rounded-2xl bg-income-bg text-income-fg"><Sparkles aria-hidden="true" className="size-7" /></span>
          <h2 className="mt-4 font-serif text-xl text-foreground">{goals.length ? "Nenhum objetivo neste filtro" : "Qual sonho vem primeiro?"}</h2>
          <p className="mt-1 max-w-xs text-sm text-muted-foreground">{goals.length ? "Escolha outra opção para ver seus planos." : "Criem uma meta e acompanhem cada conquista juntos."}</p>
          {!goals.length && <button type="button" onClick={() => setCreateOpen(true)} className="mt-4 min-h-11 rounded-2xl bg-brand px-5 font-bold text-primary-foreground">Criar objetivo</button>}
        </section>
      ) : (
        <ul className="mt-5 flex flex-col gap-3 px-5 lg:grid lg:grid-cols-2 xl:grid-cols-3 dv-stagger">
          {filtered.map((goal) => {
            const percent = Math.min(100, Math.round(goal.current_cents / goal.target_cents * 100));
            const done = goal.current_cents >= goal.target_cents;
            const remaining = Math.max(0, goal.target_cents - goal.current_cents);
            const Icon = ICONS.find((item) => item.name === goal.icon)?.Icon ?? Sparkles;
            return (
              <li key={goal.id} className="rounded-3xl bg-card p-4 shadow-(--shadow-soft)">
                <div className="flex items-start gap-3">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-income-bg text-income-fg"><Icon aria-hidden="true" className="size-6" /></span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="truncate font-serif text-xl text-foreground">{goal.name}</h2>
                        <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-cream px-2 py-0.5 text-xs font-semibold text-muted-foreground">{goal.scope === "couple" ? "Casal" : goal.owner_id === couple?.userId ? "Só eu" : "Individual"}</span>
                      </div>
                      {done && <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-income-bg px-2 py-1 text-xs font-bold text-income-fg"><Check aria-hidden="true" className="size-3.5" /> Concluído</span>}
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex items-start gap-4">
                  <DreamVault percent={percent} name={goal.name} celebrate={celebratingGoalId === goal.id} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-serif text-xl text-brand sm:text-2xl">{brl(goal.current_cents)}<span className="ml-1 font-sans text-xs text-muted-foreground sm:text-sm">guardados</span></p>
                    <p className="text-xs font-semibold text-foreground sm:text-sm">{percent}% <span className="text-muted-foreground">de {brl(goal.target_cents)}</span></p>
                    <div role="progressbar" aria-label={"Progresso de " + goal.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="mt-2 h-3 overflow-hidden rounded-full bg-track">
                      <div className="h-full origin-left rounded-full bg-brand-mint transition-transform duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none" style={{ transform: "scaleX(" + (percent / 100) + ")" }} />
                    </div>
                    <p className={"mt-3 break-words text-sm leading-relaxed " + (done ? "font-semibold text-income-fg" : "text-muted-foreground")}>{effort(goal.target_cents, goal.current_cents, goal.target_date, goal.scope === "couple" && couple?.partner ? 2 : 1)}</p>
                  </div>
                </div>
                {couple && (() => {
                  const goalContributions = contributions.filter((c) => c.goal_id === goal.id);
                  const people = goal.scope === "couple" && couple.partner ? [couple.me, couple.partner] : [couple.me];
                  const totals = contributionTotals(goalContributions, people.map((person) => person.id));
                  const showHistory = historyGoalId === goal.id;
                  return (
                    <div className="mt-4 rounded-2xl bg-cream px-3 py-3">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                        {people.map((person, index) => (
                          <span key={person.id} className="inline-flex min-w-0 items-center gap-2 text-sm">
                            <PersonAvatar name={person.name} url={person.avatar_url} size={26} />
                            <span className="min-w-0">
                              <span className="block truncate text-xs font-semibold text-foreground">{person.id === couple.userId ? "Você" : firstName(person)}</span>
                              <span className="block text-xs tabular-nums text-muted-foreground">{brl(totals[index]?.total ?? 0)} guardados</span>
                            </span>
                          </span>
                        ))}
                        <button type="button" aria-expanded={showHistory} onClick={() => setHistoryGoalId(showHistory ? null : goal.id)} className="ml-auto min-h-9 rounded-xl px-2 text-xs font-bold text-brand focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40">
                          {showHistory ? "Ocultar aportes" : "Ver aportes (" + goalContributions.length + ")"}
                        </button>
                      </div>
                      {showHistory && (
                        goalContributions.length === 0 ? (
                          <p className="mt-2 text-xs text-muted-foreground">Nenhum aporte ainda. A primeira barra do cofre espera por vocês.</p>
                        ) : (
                          <ul className="mt-2 flex flex-col divide-y divide-track">
                            {goalContributions.slice(0, 12).map((contribution) => (
                              <li key={contribution.id} className="flex items-baseline justify-between gap-3 py-2 text-sm">
                                <span className="min-w-0">
                                  <span className="font-semibold text-foreground">{contribution.user_id === couple.userId ? "Você" : firstName(couple.partner)}</span>
                                  <span className="text-muted-foreground"> · {new Date(contribution.contribution_date + "T12:00:00").toLocaleDateString("pt-BR")}</span>
                                  {contribution.note && <span className="block truncate text-xs text-muted-foreground">{contribution.note}</span>}
                                </span>
                                <span className="shrink-0 font-bold tabular-nums text-income-fg">+{brl(contribution.amount_cents)}</span>
                              </li>
                            ))}
                          </ul>
                        )
                      )}
                    </div>
                  );
                })()}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-track pt-3">
                  <span className="text-xs text-muted-foreground">{done ? "A meta virou conquista." : brl(remaining) + " para alcançar"}</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" onClick={() => setEditGoal(goal)} aria-label={"Editar objetivo " + goal.name} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-brand/30 px-3 text-sm font-semibold text-brand hover:bg-income-bg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40">Editar</button>
                    {!done && <button type="button" onClick={() => setContributeGoal(goal)} className="min-h-12 flex-1 rounded-xl bg-brand px-5 text-sm font-bold text-primary-foreground shadow-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40 transition-transform duration-150 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100">Guardar valor</button>}
                    <button type="button" onClick={() => { setDeleteConfirmation(""); setDeleteGoal(goal); }} aria-label={"Excluir objetivo " + goal.name} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-expense-fg/40 px-3 text-sm font-semibold text-expense-fg hover:bg-expense-bg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-expense-fg/40">
                      <Trash2 aria-hidden="true" className="size-4" /> Excluir
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {couple && !couple.partner && <p className="mx-5 mt-4 rounded-2xl bg-income-bg px-4 py-3 text-sm text-income-fg">Conecte seu parceiro para criar objetivos compartilhados.</p>}

      {createPortal(
        <div
          className="fab-wrap"
        >
          <button
            type="button"
            aria-label="Novo objetivo"
            aria-haspopup="dialog"
            aria-expanded={createOpen}
            title="Novo objetivo"
            onClick={() => setCreateOpen(true)}
            className="pointer-events-auto ml-auto flex size-14 shrink-0 items-center justify-center rounded-full bg-brand-mint text-brand shadow-(--shadow-fab) transition-transform duration-150 hover:scale-[1.02] active:scale-[0.96] motion-reduce:transition-none motion-reduce:hover:scale-100 motion-reduce:active:scale-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50"
          >
            <Plus aria-hidden="true" className="size-6" strokeWidth={2.5} />
          </button>
        </div>,
        document.body,
      )}

      <GoalForm
        open={createOpen} onOpenChange={setCreateOpen} hasPartner={!!couple?.partner} initialIdea={ideia} initialIcon={icone}
        pending={createGoal.isPending} accounts={activeAccounts} onCreate={(values) => createGoal.mutate(values)}
      />
      <EditGoalForm
        goal={editGoal} onOpenChange={(open) => !open && setEditGoal(null)}
        hasPartner={!!couple?.partner} pending={updateGoal.isPending}
        onSave={(values) => updateGoal.mutate(values)}
      />
      <ContributionForm
        goal={contributeGoal} onOpenChange={(open) => !open && setContributeGoal(null)}
        pending={contribute.isPending} accounts={activeAccounts} onContribute={(values) => contribute.mutate(values)}
      />
      <Dialog open={!!deleteGoal} onOpenChange={(open) => { if (!open && !removeGoal.isPending) { setDeleteGoal(null); setDeleteConfirmation(""); } }}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-[440px] max-h-[min(90dvh,680px)] overflow-x-hidden overflow-y-auto overscroll-contain rounded-3xl bg-cream p-4 sm:p-6">
          <DialogHeader className="text-left">
            <DialogTitle className="break-words font-serif text-xl font-normal leading-tight text-brand sm:text-2xl">Antes de deixar esse objetivo para trás...</DialogTitle>
            <DialogDescription className="min-w-0 space-y-2 break-words text-sm leading-relaxed">
              <span className="block font-semibold text-foreground">Você realmente quer desistir de “{deleteGoal?.name ?? "seu objetivo"}”?</span>
              <span className="block">Às vezes, um plano precisa de mais tempo — não de ser abandonado. Vale a pena pausar e pensar se esse sonho ainda faz sentido para você.</span>
              <span className="block font-medium text-income-fg">Ao excluir, os valores que foram reservados nas contas de origem serão devolvidos automaticamente aos respectivos saldos. O objetivo e seu histórico de aportes serão removidos permanentemente.</span>
            </DialogDescription>
          </DialogHeader>
          <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold text-foreground">
            Para confirmar, escreva <span className="font-bold text-expense-fg">adiar</span>
            <input
              autoComplete="off"
              value={deleteConfirmation}
              onChange={(event) => setDeleteConfirmation(event.target.value)}
              placeholder="Digite: adiar"
              disabled={removeGoal.isPending}
              className="min-h-12 w-full min-w-0 rounded-xl border border-track bg-card px-3 font-normal outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40"
            />
          </label>
          <div className="flex flex-col gap-2 pt-1 sm:flex-row">
            <Button type="button" variant="outline" disabled={removeGoal.isPending} onClick={() => { setDeleteGoal(null); setDeleteConfirmation(""); }} className="min-h-11 w-full min-w-0 flex-1 rounded-xl">Manter meu objetivo</Button>
            <Button type="button" disabled={!deleteGoal || deleteConfirmation.trim().toLocaleLowerCase("pt-BR") !== "adiar" || removeGoal.isPending} onClick={() => deleteGoal && removeGoal.mutate(deleteGoal)} className="min-h-11 w-full min-w-0 flex-1 rounded-xl bg-expense-fg text-white hover:bg-expense-fg/90">
              {removeGoal.isPending ? "Excluindo..." : "Confirmar exclusão"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}

function GoalForm({ open, onOpenChange, hasPartner, pending, initialIdea, initialIcon, accounts, onCreate }: {
  open: boolean; onOpenChange: (open: boolean) => void; hasPartner: boolean; pending: boolean; initialIdea?: string | undefined; initialIcon?: IconName | undefined;
  accounts: { id: string; label: string; balance: number }[];
  onCreate: (values: { name: string; target: number; current: number; icon: IconName; scope: Scope; date: string | null; accountId: string | null }) => void;
}) {
  const [name, setName] = useState(initialIdea ?? "");
  const [targetInput, setTargetInput] = useState("");
  const [currentInput, setCurrentInput] = useState("");
  const [accountId, setAccountId] = useState("");
  const [icon, setIcon] = useState<IconName>(initialIcon ?? "sparkles");
  const [scope, setScope] = useState<Scope>(hasPartner ? "couple" : "individual");
  const [date, setDate] = useState("");
  const [dateChoice, setDateChoice] = useState<string | null>(null);
  useEffect(() => { if (open) { if (initialIdea) setName(initialIdea); if (initialIcon) setIcon(initialIcon); } }, [open, initialIdea, initialIcon]);

  const target = parseMoney(targetInput);
  const current = readMoney(currentInput);
  const selectedAccount = accounts.find((account) => account.id === accountId) ?? null;
  const months = date ? monthsUntil(date) : null;
  const monthly = target !== null && current !== null && months ? Math.ceil(Math.max(0, target - current) / months) : null;
  const remaining = target !== null && current !== null ? Math.max(0, target - current) : null;

  const reset = () => { setName(initialIdea ?? ""); setTargetInput(""); setCurrentInput(""); setAccountId(""); setIcon(initialIcon ?? "sparkles"); setScope(hasPartner ? "couple" : "individual"); setDate(""); setDateChoice(null); };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !target || current === null || current > target || (current > 0 && (!selectedAccount || selectedAccount.balance < current)) || !hasPartner && scope === "couple" || (date && date <= todayISO())) return;
    onCreate({ name: name.trim(), target, current, icon, scope, date: date || null, accountId: current > 0 ? accountId : null });
    reset();
  };
  const chooseIdea = (idea: { label: string; icon: IconName }) => { setName(idea.label === "Outro" ? "" : idea.label); setIcon(idea.icon); };
  const selectMonths = (value: number | null) => {
    setDateChoice(value === null ? "none" : String(value));
    setDate(value === null ? "" : quickDate(value));
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) reset(); onOpenChange(next); }}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-3 overflow-x-hidden overflow-y-auto overscroll-contain rounded-3xl bg-cream p-4 sm:max-h-[min(88dvh,760px)] sm:max-w-[440px] sm:gap-3 sm:p-5">
        <DialogHeader className="pr-8 text-left">
          <span className="mb-1 inline-flex w-fit items-center gap-1.5 rounded-full bg-income-bg px-2.5 py-1 text-[11px] font-bold tracking-wide text-income-fg">
            <Target aria-hidden="true" className="size-3.5" /> PLANEJAMENTO
          </span>
          <DialogTitle className="font-serif text-2xl font-normal leading-tight text-brand">Novo objetivo</DialogTitle>
          <DialogDescription className="text-sm leading-relaxed">
            Transforme um plano em uma meta clara, com valor e prazo que façam sentido para vocês.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="flex flex-col gap-3">
          <section aria-labelledby="goal-values-title" className="flex flex-col gap-2.5">
            <h3 id="goal-values-title" className="sr-only">Valores do objetivo</h3>
            <label className="flex flex-col items-center gap-1 rounded-3xl border border-brand/10 bg-card px-4 py-3">
              <span className="text-xs font-semibold uppercase tracking-[1px] text-muted-foreground">Valor da meta</span>
              <span className="flex w-full items-baseline justify-center gap-1">
                <span className="font-serif text-2xl text-muted-foreground">R$</span>
                <input name="targetAmount" autoComplete="off" required inputMode="decimal" value={targetInput} onChange={(event) => setTargetInput(maskMoney(event.target.value))}
                  placeholder="0,00" className="w-full min-w-0 max-w-[240px] bg-transparent text-center font-serif text-[34px] leading-tight text-brand outline-hidden placeholder:text-muted-foreground/50" />
              </span>
              {targetInput && !target && <span className="text-xs font-normal text-expense-fg">Informe um valor válido.</span>}
            </label>
            <label className="flex flex-col gap-1 rounded-2xl border border-track bg-card px-3 py-2.5">
              <span className="text-xs font-semibold text-foreground">Já temos <span className="font-normal text-muted-foreground">(opcional)</span></span>
              <span className="flex min-h-8 items-center gap-2">
                <span className="text-sm font-semibold text-muted-foreground">R$</span>
                <input name="currentAmount" autoComplete="off" inputMode="decimal" value={currentInput} onChange={(event) => setCurrentInput(maskMoney(event.target.value))}
                  placeholder="0,00" className="min-w-0 flex-1 bg-transparent text-base font-semibold tabular-nums text-foreground outline-hidden placeholder:text-muted-foreground/50" />
              </span>
              {current !== null && target && current > target && <span className="text-xs font-normal text-expense-fg">Não pode superar a meta.</span>}
              {currentInput && current === null && <span className="text-xs font-normal text-expense-fg">Informe um valor válido.</span>}
            </label>
          </section>

          <section aria-labelledby="goal-ideas-title">
            <div className="mb-2.5 flex items-center justify-between gap-3">
              <h3 id="goal-ideas-title" className="text-sm font-bold text-foreground">O que vocês querem realizar?</h3>
              <span className="text-[11px] font-medium text-muted-foreground">Comece por uma ideia</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {IDEAS.map((idea) => {
                const IdeaIcon = ICONS.find((item) => item.name === idea.icon)?.Icon ?? Sparkles;
                const selected = name === idea.label;
                return (
                  <button key={idea.label} type="button" aria-pressed={selected} onClick={() => chooseIdea(idea)}
                    className={"inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold transition-[background-color,border-color,color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40 " +
                      (selected ? "border-brand bg-income-bg text-brand shadow-sm" : "border-track bg-card text-foreground hover:border-brand/40 hover:bg-income-bg/60")}>
                    <IdeaIcon aria-hidden="true" className="size-3.5" />{idea.label}
                  </button>
                );
              })}
            </div>
          </section>

          <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
            Nome do objetivo
            <input name="goalName" autoComplete="off" required maxLength={80} value={name} onChange={(event) => setName(event.target.value)}
              placeholder="Ex.: Nossa próxima viagem"
              className="min-h-12 rounded-2xl border border-track bg-card px-4 text-sm font-normal outline-hidden transition-[border-color,box-shadow] duration-150 placeholder:text-muted-foreground/70 focus-visible:border-brand/60 focus-visible:ring-2 focus-visible:ring-brand/20" />
          </label>

          {current !== null && current > 0 && (
            <section className="rounded-2xl border border-brand/15 bg-income-bg/50 p-3.5">
              <label className="flex flex-col gap-2 text-sm font-semibold text-foreground">
                <span>De qual conta sairá o valor já guardado?</span>
                {accounts.length > 0 ? (
                  <select value={accountId} onChange={(event) => setAccountId(event.target.value)} required
                    className="min-h-11 w-full rounded-xl border border-track bg-card px-3 text-sm font-normal outline-hidden focus-visible:ring-2 focus-visible:ring-brand/30">
                    <option value="">Selecione uma conta</option>
                    {accounts.map((account) => <option key={account.id} value={account.id}>{account.label} · disponível {brl(account.balance)}</option>)}
                  </select>
                ) : <span className="rounded-xl bg-expense-bg p-3 text-xs font-normal text-expense-fg">Cadastre uma conta bancária antes de informar um valor já guardado para este objetivo.</span>}
              </label>
              {selectedAccount && selectedAccount.balance < current && <p className="mt-1.5 text-xs text-expense-fg">Saldo insuficiente. Disponível: {brl(selectedAccount.balance)}.</p>}
              {accounts.length > 0 && <p className="mt-2 text-xs leading-relaxed text-muted-foreground">O valor será reservado e descontado do saldo disponível da conta, sem ser classificado como despesa.</p>}
            </section>
          )}

          <section aria-labelledby="goal-icon-title">
            <h3 id="goal-icon-title" className="mb-2.5 text-sm font-bold text-foreground">Escolha um símbolo para o objetivo</h3>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
              {ICONS.map(({ name: option, label, Icon }) => (
                <button key={option} type="button" aria-label={label} aria-pressed={icon === option} onClick={() => setIcon(option)}
                  className={"flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl border px-1.5 py-2 transition-[background-color,border-color,color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.96] motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40 " +
                    (icon === option ? "border-brand bg-income-bg text-brand shadow-sm" : "border-track bg-card text-muted-foreground hover:border-brand/40 hover:text-brand")}>
                  <Icon aria-hidden="true" className="size-5" />
                  <span className="text-[10px] font-semibold">{label}</span>
                </button>
              ))}
            </div>
          </section>

          <section aria-labelledby="goal-deadline-title">
            <div className="mb-2.5">
              <h3 id="goal-deadline-title" className="text-sm font-bold text-foreground">Quando querem realizar?</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">Escolha um prazo sugerido ou defina uma data.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {MONTHS.map(({ label, value }) => {
                const key = value === null ? "none" : String(value);
                return <button key={label} type="button" aria-pressed={dateChoice === key} onClick={() => selectMonths(value)}
                  className={"min-h-10 rounded-full border px-3.5 text-xs font-semibold transition-[background-color,border-color,color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40 " +
                    (dateChoice === key ? "border-brand bg-brand text-primary-foreground" : "border-track bg-card text-foreground hover:border-brand/40")}>{label}</button>;
              })}
              <label className={"relative inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors duration-200 motion-reduce:transition-none focus-within:ring-2 focus-within:ring-brand/40 " +
                (dateChoice === "custom" ? "border-brand bg-brand text-primary-foreground" : "border-track bg-card text-foreground hover:border-brand/40")}>
                <CalendarDays aria-hidden="true" className="size-3.5" /> Escolher data
                <input name="targetDate" autoComplete="off" type="date" min={addDays(todayISO(), 1)} value={date}
                  onChange={(event) => { setDate(event.target.value); setDateChoice("custom"); }}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label="Escolher data do objetivo" />
              </label>
            </div>
            {date && <p className="mt-2 text-xs font-medium text-brand">Prazo escolhido: {new Date(date + "T12:00:00").toLocaleDateString("pt-BR")}</p>}
          </section>

          <section aria-labelledby="goal-scope-title">
            <div className="mb-2.5">
              <h3 id="goal-scope-title" className="text-sm font-bold text-foreground">Quem vai construir esse objetivo?</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">Defina se o plano é compartilhado ou individual.</p>
            </div>
            <div role="group" aria-label="Quem contribui?" className="relative grid grid-cols-2 rounded-2xl bg-card p-1 shadow-(--shadow-soft)">
              <div aria-hidden="true" className={"absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-xl bg-brand transition-transform duration-200 ease-[cubic-bezier(0.77,0,0.175,1)] motion-reduce:transition-none " + (scope === "individual" ? "translate-x-full" : "")} />
              <button type="button" aria-pressed={scope === "couple"} disabled={!hasPartner} onClick={() => setScope("couple")}
                className={"relative z-10 min-h-11 rounded-xl text-sm font-semibold transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40 disabled:cursor-not-allowed disabled:opacity-50 " +
                  (scope === "couple" ? "text-primary-foreground" : "text-foreground")}>Casal</button>
              <button type="button" aria-pressed={scope === "individual"} onClick={() => setScope("individual")}
                className={"relative z-10 min-h-11 rounded-xl text-sm font-semibold transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40 " +
                  (scope === "individual" ? "text-primary-foreground" : "text-foreground")}>Só eu</button>
            </div>
            {!hasPartner && <p className="mt-1.5 text-xs text-muted-foreground">Conecte seu parceiro para criar uma meta do casal.</p>}
          </section>

          <section aria-live="polite" className="rounded-2xl border border-income-fg/15 bg-income-bg px-4 py-3.5">
            <div className="flex items-center gap-2 text-sm font-bold text-income-fg">
              <CircleDollarSign aria-hidden="true" className="size-4" /> Seu plano mensal
            </div>
            {target && current !== null && current <= target ? (
              <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                <div><span className="text-income-fg/75">Meta total</span><p className="mt-0.5 font-bold tabular-nums text-income-fg">{brl(target)}</p></div>
                <div><span className="text-income-fg/75">Ainda falta</span><p className="mt-0.5 font-bold tabular-nums text-income-fg">{brl(remaining ?? 0)}</p></div>
                <p className="col-span-2 border-t border-income-fg/15 pt-2 text-sm leading-relaxed text-income-fg">
                  {!date ? "Escolha um prazo para descobrir quanto guardar por mês." : !monthly ? "Objetivo já alcançado. Vocês chegaram lá!" : <>Para alcançar em {months} {months === 1 ? "mês" : "meses"}, planejem guardar <strong>{brl(monthly)}/mês</strong>.</>}
                </p>
              </div>
            ) : <p className="mt-1 text-xs leading-relaxed text-income-fg">Preencha o valor da meta para visualizar quanto falta e planejar os próximos passos.</p>}
          </section>

          <div className="flex flex-col gap-3 border-t border-track pt-4">
            <p className="text-xs leading-relaxed text-muted-foreground">
              {!target ? "Informe o valor da meta para continuar." : current === null || current > target ? "Revise o valor que já têm guardado." : current > 0 && (!selectedAccount || selectedAccount.balance < current) ? "Escolha uma conta com saldo suficiente para reservar o valor." : !hasPartner && scope === "couple" ? "Conecte seu parceiro para criar uma meta compartilhada." : date && date <= todayISO() ? "Escolha um prazo futuro." : "Os valores e o prazo poderão ser acompanhados na área de objetivos."}
            </p>
            <Button type="submit" disabled={pending || !name.trim() || !target || current === null || current > target || (current > 0 && (!selectedAccount || selectedAccount.balance < current)) || (!hasPartner && scope === "couple") || !!(date && date <= todayISO())}
              className="min-h-12 w-full rounded-2xl bg-brand text-base font-bold text-primary-foreground shadow-sm transition-[transform,opacity] duration-150 hover:bg-brand active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100">
              {pending ? "Criando objetivo..." : "Criar objetivo"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditGoalForm({ goal, onOpenChange, hasPartner, pending, onSave }: {
  goal: GoalRow | null;
  onOpenChange: (open: boolean) => void;
  hasPartner: boolean;
  pending: boolean;
  onSave: (values: { goal: GoalRow; name: string; target: number; icon: IconName; scope: Scope; date: string | null }) => void;
}) {
  const [name, setName] = useState("");
  const [targetInput, setTargetInput] = useState("");
  const [icon, setIcon] = useState<IconName>("sparkles");
  const [scope, setScope] = useState<Scope>("individual");
  const [date, setDate] = useState("");
  useEffect(() => {
    if (goal) {
      setName(goal.name);
      setTargetInput((goal.target_cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
      setIcon((ICONS.some((item) => item.name === goal.icon) ? goal.icon : "sparkles") as IconName);
      setScope(goal.scope);
      setDate(goal.target_date ?? "");
    }
  }, [goal]);
  const target = parseMoney(targetInput);
  const validDate = !date || date > todayISO();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!goal || !name.trim() || !target || target < goal.current_cents || !validDate || (!hasPartner && scope === "couple")) return;
    onSave({ goal, name: name.trim(), target, icon, scope, date: date || null });
  };
  return (
    <Dialog open={!!goal} onOpenChange={(open) => !open && onOpenChange(false)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-3xl bg-cream p-5 sm:max-w-[480px]">
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="font-serif text-2xl font-normal text-brand">Editar objetivo</DialogTitle>
          <DialogDescription>Atualize seu plano sem alterar os aportes já realizados.</DialogDescription>
        </DialogHeader>
        {goal && <form onSubmit={submit} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
            Nome do objetivo
            <input autoComplete="off" required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} className="min-h-12 rounded-2xl border border-track bg-card px-3 font-normal outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40" />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
            Valor da meta
            <span className="flex min-h-12 items-center rounded-2xl border border-track bg-card px-3"><span className="mr-2 text-muted-foreground">R$</span><input autoComplete="off" required inputMode="decimal" value={targetInput} onChange={(event) => setTargetInput(event.target.value)} className="min-w-0 flex-1 bg-transparent font-normal outline-hidden" /></span>
            {target !== null && target < goal.current_cents && <span className="text-xs font-normal text-expense-fg">A meta não pode ser menor que o valor já guardado ({brl(goal.current_cents)}).</span>}
            {targetInput && !target && <span className="text-xs font-normal text-expense-fg">Informe um valor válido.</span>}
          </label>
          <p className="rounded-xl bg-income-bg px-3 py-2 text-xs text-income-fg">Já guardado: <strong>{brl(goal.current_cents)}</strong>. Esse valor e o histórico de aportes serão preservados.</p>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-foreground">Ícone</legend>
            <div className="flex flex-wrap gap-2">
              {ICONS.map(({ name: option, label, Icon }) => (
                <button key={option} type="button" aria-label={label} aria-pressed={icon === option} onClick={() => setIcon(option)} className={"flex size-11 items-center justify-center rounded-2xl border focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40 " + (icon === option ? "border-brand bg-income-bg text-brand" : "border-track bg-card text-muted-foreground")}>
                  <Icon aria-hidden="true" className="size-5" />
                </button>
              ))}
            </div>
          </fieldset>
          <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
            Prazo
            <input type="date" min={addDays(todayISO(), 1)} value={date} onChange={(event) => setDate(event.target.value)} className="min-h-12 rounded-2xl border border-track bg-card px-3 font-normal" />
            <span className="text-xs font-normal text-muted-foreground">Deixe em branco para não definir um prazo.</span>
            {!validDate && <span className="text-xs font-normal text-expense-fg">Escolha uma data futura.</span>}
          </label>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-foreground">Quem contribui?</legend>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" aria-pressed={scope === "couple"} disabled={!hasPartner} onClick={() => setScope("couple")} className={"min-h-11 rounded-2xl font-semibold disabled:cursor-not-allowed disabled:opacity-50 " + (scope === "couple" ? "bg-brand text-primary-foreground" : "bg-card text-foreground")}>Casal</button>
              <button type="button" aria-pressed={scope === "individual"} onClick={() => setScope("individual")} className={"min-h-11 rounded-2xl font-semibold " + (scope === "individual" ? "bg-brand text-primary-foreground" : "bg-card text-foreground")}>Só eu</button>
            </div>
          </fieldset>
          <Button type="submit" disabled={pending || !name.trim() || !target || target < goal.current_cents || !validDate || (!hasPartner && scope === "couple")} className="min-h-12 rounded-2xl bg-brand text-base font-bold text-primary-foreground hover:bg-brand">
            {pending ? "Salvando..." : "Salvar alterações"}
          </Button>
        </form>}
      </DialogContent>
    </Dialog>
  );
}

function ContributionForm({ goal, onOpenChange, pending, accounts, onContribute }: {
  goal: GoalRow | null; onOpenChange: (open: boolean) => void; pending: boolean;
  accounts: { id: string; label: string; balance: number }[];
  onContribute: (values: { goal: GoalRow; amount: number; note: string; date: string; accountId: string }) => void;
}) {
  const [amountInput, setAmountInput] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(todayISO());
  const [accountId, setAccountId] = useState("");
  const amount = parseMoney(amountInput);
  const remaining = goal ? goal.target_cents - goal.current_cents : 0;
  const selectedAccount = accounts.find((account) => account.id === accountId) ?? null;
  const reset = () => { setAmountInput(""); setNote(""); setDate(todayISO()); setAccountId(""); };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!goal || !amount || amount > remaining || !date || !selectedAccount || selectedAccount.balance < amount) return;
    onContribute({ goal, amount, note: note.trim(), date, accountId });
    reset();
  };
  return (
    <Dialog open={!!goal} onOpenChange={(open) => { if (!open) reset(); onOpenChange(open); }}>
      <DialogContent className="grid w-[calc(100%-2rem)] max-w-[400px] max-h-[min(90dvh,680px)] min-w-0 overflow-y-auto rounded-3xl border-track bg-cream p-4 sm:p-5">
        <DialogHeader className="min-w-0 pr-8 text-left">
          <DialogTitle className="font-serif text-2xl font-normal text-brand">Guardar para o sonho</DialogTitle>
          <DialogDescription className="break-words">{goal ? goal.name + " · faltam " + brl(remaining) : "Registre um novo aporte."}</DialogDescription>
        </DialogHeader>
        {goal && <form onSubmit={submit} className="flex min-w-0 flex-col gap-3">
          <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold text-foreground">
            Valor do aporte
            <span className="flex min-h-12 min-w-0 items-center rounded-2xl border border-track bg-card px-3"><span className="mr-2 shrink-0 text-muted-foreground">R$</span><input name="contributionAmount" autoComplete="off" required autoFocus inputMode="decimal" value={amountInput} onChange={(event) => setAmountInput(event.target.value)} placeholder="0,00" className="w-full min-w-0 flex-1 bg-transparent font-normal outline-hidden" /></span>
            {amount && amount > remaining && <span className="text-xs font-normal text-expense-fg">O aporte máximo é {brl(remaining)}.</span>}
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold text-foreground">
            Conta para debitar
            <select required value={accountId} onChange={(event) => setAccountId(event.target.value)} className="h-12 w-full min-w-0 max-w-full rounded-2xl border border-track bg-card px-3 text-sm font-normal outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40">
              <option value="">Selecione uma conta</option>
              {accounts.map((account) => <option key={account.id} value={account.id}>{account.label} · disponível {brl(account.balance)}</option>)}
            </select>
            {selectedAccount && amount && selectedAccount.balance < amount && <span className="text-xs font-normal text-expense-fg">Saldo insuficiente. Disponível: {brl(selectedAccount.balance)}.</span>}
            <span className="text-xs leading-relaxed font-normal text-muted-foreground">O valor será descontado desta conta e registrado como aporte, sem entrar nas despesas.</span>
          </label>
          <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold text-foreground">
              Data
              <input name="contributionDate" autoComplete="off" type="date" required max={todayISO()} value={date} onChange={(event) => setDate(event.target.value)} className="h-12 w-full min-w-0 rounded-2xl border border-track bg-card px-3 text-sm font-normal" />
            </label>
            <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold text-foreground">
              Observação <span className="font-normal text-muted-foreground">(opcional)</span>
              <input name="contributionNote" autoComplete="off" maxLength={160} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Ex.: bônus do trabalho" className="h-12 w-full min-w-0 rounded-2xl border border-track bg-card px-3 text-sm font-normal outline-hidden focus-visible:ring-2 focus-visible:ring-brand/40" />
            </label>
          </div>
          <Button type="submit" disabled={pending || !amount || amount > remaining || !date || !selectedAccount || selectedAccount.balance < amount} className="mt-1 min-h-12 w-full rounded-2xl bg-brand font-bold text-primary-foreground hover:bg-brand">
            {pending ? "Guardando..." : "Confirmar aporte"}
          </Button>
        </form>}
      </DialogContent>
    </Dialog>
  );
}
