import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { RecurrenceException, RecurrenceOverride, Tx } from "@/lib/finance";

export type Profile = { id: string; name: string; email: string | null; avatar_url: string | null; notify_enabled: boolean };
export type Category = { id: string; name: string; type: "expense" | "income"; icon: string; color: string; sort: number; couple_id: string | null };
export type Transaction = Tx & {
  couple_id: string;
  user_id: string;
  description: string;
  created_at: string;
  updated_at: string;
  paid: boolean;
  notes: string;
  installment_group_id: string | null;
  installment_number: number | null;
  installment_total: number | null;
  account_id: string | null;
};
export type Notification = { id: string; title: string; message: string; is_read: boolean; created_at: string; type: string; sender_id: string | null; related_entity_id: string | null; related_entity_type: string | null };

export const keys = {
  couple: ["couple"] as const,
  categories: ["categories"] as const,
  tx: (c: string) => ["tx", c] as const,
  notif: ["notif"] as const,
  limits: (c: string) => ["limits", c] as const,
  accounts: (c: string) => ["accounts", c] as const,
  alignment: ["alignment"] as const,
  goals: (c: string) => ["goals", c] as const,
  goalContributions: (c: string) => ["goal-contributions", c] as const,
};

export async function loadCouple() {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Sem sessão");
  const { data: coupleId, error } = await supabase.rpc("ensure_couple");
  if (error) throw error;
  const { data: members, error: e2 } = await supabase.from("couple_members").select("user_id").eq("couple_id", coupleId);
  if (e2) throw e2;
  const ids = (members ?? []).map((m) => m.user_id);
  const { data: profiles, error: e3 } = await supabase.from("profiles").select("id,name,email,avatar_url,notify_enabled").in("id", ids);
  if (e3) throw e3;
  const me = (profiles ?? []).find((p) => p.id === u.user.id) as Profile | undefined;
  const partner = (profiles ?? []).find((p) => p.id !== u.user.id) as Profile | undefined;
  return {
    coupleId: coupleId as string,
    userId: u.user.id,
    me: me ?? { id: u.user.id, name: u.user.email ?? "", email: u.user.email ?? null, avatar_url: null, notify_enabled: true },
    partner: partner ?? null,
  };
}

export function useCouple() {
  return useQuery({ queryKey: keys.couple, queryFn: loadCouple, staleTime: 30_000 });
}

export function useCategories() {
  const { data: couple } = useCouple();
  return useQuery({
    queryKey: [...keys.categories, couple?.userId ?? "", couple?.coupleId ?? ""],
    enabled: !!couple,
    staleTime: 30_000,
    queryFn: async () => {
      if (!couple) return [];
      const { data, error } = await supabase.from("categories").select("id,name,type,icon,color,sort,couple_id").or(`couple_id.is.null,couple_id.eq.${couple.coupleId}`).order("sort").order("name");
      if (error) throw error;
      return data as Category[];
    },
  });
}

export function useTransactions(coupleId: string | undefined) {
  return useQuery({
    queryKey: keys.tx(coupleId ?? ""),
    enabled: !!coupleId,
    queryFn: async () => {
      if (!coupleId) return [];
      const all: Transaction[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase
          .from("transactions")
          .select("id,couple_id,user_id,category_id,description,amount_cents,type,transaction_date,is_recurring,recurrence_type,created_at,updated_at,paid,notes,installment_group_id,installment_number,installment_total,account_id")
          .eq("couple_id", coupleId)
          .order("transaction_date", { ascending: false })
          .order("created_at", { ascending: false })
          .range(from, from + 999);
        if (error) throw error;
        all.push(...(data as Transaction[]));
        if (!data || data.length < 1000) break;
      }
      const { data: exceptions, error: exceptionError } = await supabase
        .from("recurrence_exceptions")
        .select("transaction_id,occurrence_date,action,moved_to_date")
        .eq("couple_id", coupleId);
      if (exceptionError) throw exceptionError;
      const { data: overrides, error: overrideError } = await supabase
        .from("recurrence_occurrence_overrides")
        .select("transaction_id,occurrence_date,type,amount_cents,description,category_id,notes,account_id,paid")
        .eq("couple_id", coupleId);
      if (overrideError && !["42P01", "PGRST205"].includes(overrideError.code)) throw overrideError;
      const byTransaction = new Map<string, RecurrenceException[]>();
      for (const item of exceptions ?? []) {
        const rows = byTransaction.get(item.transaction_id) ?? [];
        rows.push({ occurrence_date: item.occurrence_date, action: item.action as RecurrenceException["action"], moved_to_date: item.moved_to_date });
        byTransaction.set(item.transaction_id, rows);
      }
      const overridesByTransaction = new Map<string, RecurrenceOverride[]>();
      for (const item of overrides ?? []) {
        const rows = overridesByTransaction.get(item.transaction_id) ?? [];
        rows.push({
          occurrence_date: item.occurrence_date,
          type: item.type as RecurrenceOverride["type"],
          amount_cents: Number(item.amount_cents),
          description: item.description,
          category_id: item.category_id,
          notes: item.notes,
          account_id: item.account_id,
          paid: item.paid,
        });
        overridesByTransaction.set(item.transaction_id, rows);
      }
      return all.map((tx) => ({
        ...tx,
        recurrence_exceptions: byTransaction.get(tx.id) ?? [],
        recurrence_overrides: overridesByTransaction.get(tx.id) ?? [],
      }));
    },
  });
}

export type CategoryLimit = { category_id: string; limit_cents: number; updated_by: string | null; updated_at: string };

export function useLimits(coupleId: string | undefined) {
  return useQuery({
    queryKey: keys.limits(coupleId ?? ""),
    enabled: !!coupleId,
    queryFn: async () => {
      if (!coupleId) return [];
      const { data, error } = await supabase.from("category_limits").select("category_id,limit_cents,updated_by,updated_at").eq("couple_id", coupleId);
      if (error) throw error;
      return data as CategoryLimit[];
    },
  });
}

export type AccountKind = "checking" | "savings" | "wallet";
export type BankAccount = { id: string; couple_id: string; owner_id: string | null; bank: string; name: string; kind: AccountKind; initial_cents: number; archived_at: string | null; created_at: string };
export type Adjustment = { id: string; account_id: string; user_id: string; delta_cents: number; reason: string; created_at: string };
export type BankStatementSnapshot = { id: string; account_id: string; period_end: string; closing_balance_cents: number; created_at: string };
export type Transfer = { id: string; user_id: string; from_account_id: string; to_account_id: string; amount_cents: number; transfer_date: string; description: string; created_at: string };
export type GoalAccountContribution = { id: string; couple_id: string; goal_id: string; account_id: string | null; user_id: string; amount_cents: number; contribution_date: string; note: string | null; created_at: string };

/** Bank accounts, audited adjustments, transfers and statement snapshots for the couple. */
export function useAccounts(coupleId: string | undefined) {
  return useQuery({
    queryKey: keys.accounts(coupleId ?? ""),
    enabled: !!coupleId,
    queryFn: async () => {
      if (!coupleId) return { accounts: [], adjustments: [], transfers: [], statements: [], contributions: [] };
      const [a, j, t, s, c] = await Promise.all([
        supabase.from("bank_accounts").select("id,couple_id,owner_id,bank,name,kind,initial_cents,archived_at,created_at").eq("couple_id", coupleId).order("created_at"),
        supabase.from("account_adjustments").select("id,account_id,user_id,delta_cents,reason,created_at").eq("couple_id", coupleId).order("created_at", { ascending: false }),
        supabase.from("account_transfers").select("id,user_id,from_account_id,to_account_id,amount_cents,transfer_date,description,created_at").eq("couple_id", coupleId).order("transfer_date", { ascending: false }).order("created_at", { ascending: false }),
        supabase.from("bank_statement_imports").select("id,account_id,period_end,closing_balance_cents,created_at").eq("couple_id", coupleId).order("period_end", { ascending: false }).order("created_at", { ascending: false }),
        supabase.from("goal_contributions").select("id,couple_id,goal_id,account_id,user_id,amount_cents,contribution_date,note,created_at").eq("couple_id", coupleId).not("account_id", "is", null),
      ]);
      if (a.error) throw a.error;
      if (j.error) throw j.error;
      if (t.error) throw t.error;
      if (s.error) throw s.error;
      if (c.error && !["42703", "PGRST204"].includes(c.error.code)) throw c.error;
      return {
        accounts: a.data as BankAccount[],
        adjustments: j.data as Adjustment[],
        transfers: t.data as Transfer[],
        statements: s.data as BankStatementSnapshot[],
        contributions: (c.data ?? []) as GoalAccountContribution[],
      };
    },
  });
}

export type GoalContribution = GoalAccountContribution;

/** Every contribution to the couple's goals (including legacy ones without an account), newest first. */
export function useGoalContributions(coupleId: string | undefined) {
  return useQuery({
    queryKey: keys.goalContributions(coupleId ?? ""),
    enabled: !!coupleId,
    queryFn: async () => {
      if (!coupleId) return [] as GoalContribution[];
      const { data, error } = await supabase
        .from("goal_contributions")
        .select("id,couple_id,goal_id,account_id,user_id,amount_cents,contribution_date,note,created_at")
        .eq("couple_id", coupleId)
        .order("contribution_date", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as GoalContribution[];
    },
  });
}

export function useNotifications() {
  return useQuery({
    queryKey: keys.notif,
    queryFn: async () => {
      const { data, error } = await supabase.from("notifications").select("id,title,message,is_read,created_at,type,sender_id,related_entity_id,related_entity_type").order("created_at", { ascending: false }).limit(50);
      if (error) {
        const missingAuraColumns = error.code === "42703" || error.code === "PGRST204" || /related_entity_(id|type)/i.test(error.message);
        if (!missingAuraColumns) throw error;
        // Keep the existing notification center usable while the Aura migration is being applied.
        const fallback = await supabase.from("notifications").select("id,title,message,is_read,created_at,type,sender_id").order("created_at", { ascending: false }).limit(50);
        if (fallback.error) throw fallback.error;
        return (fallback.data ?? []).map((item) => ({ ...item, related_entity_id: null, related_entity_type: null })) as Notification[];
      }
      return data as Notification[];
    },
  });
}

/** Live sync: data-free broadcasts on private couple/user topics trigger refetches. */
export function useLiveSync(coupleId: string | undefined, userId: string | undefined) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!coupleId || !userId) return;
    let first = true;
    const refresh = () => {
      qc.invalidateQueries({ queryKey: ["tx"] });
      qc.invalidateQueries({ queryKey: ["aura-finance-snapshot"] });
      qc.invalidateQueries({ queryKey: keys.notif });
      qc.invalidateQueries({ queryKey: ["limits"] });
      qc.invalidateQueries({ queryKey: ["accounts"] });
      qc.invalidateQueries({ queryKey: ["goals"] });
      qc.invalidateQueries({ queryKey: ["goal-contributions"] });
      qc.invalidateQueries({ queryKey: keys.categories });
      qc.invalidateQueries({ queryKey: keys.couple });
      qc.invalidateQueries({ queryKey: keys.alignment });
      qc.invalidateQueries({ queryKey: ["alignment-comparison"] });
      qc.invalidateQueries({ queryKey: ["aura-conversation-history"] });
      qc.invalidateQueries({ queryKey: ["aura-conversation"] });
      qc.invalidateQueries({ queryKey: ["aura-conversation-participants"] });
    };
    let t: ReturnType<typeof setTimeout> | undefined;
    const debounced = () => {
      clearTimeout(t);
      t = setTimeout(refresh, 250);
    };
    let cancelled = false;
    const chans: ReturnType<typeof supabase.channel>[] = [];
    void (async () => {
      await supabase.realtime.setAuth();
      if (cancelled) return;
      chans.push(
        supabase
          .channel(`couple:${coupleId}`, { config: { private: true } })
          .on("broadcast", { event: "changed" }, debounced)
          .on("postgres_changes", { event: "*", schema: "public", table: "recurrence_exceptions", filter: `couple_id=eq.${coupleId}` }, debounced)
          // Goals/contributions have no ring trigger yet; listen directly so a
          // partner's contribution appears on this open screen (Cofre do Sonho).
          .on("postgres_changes", { event: "*", schema: "public", table: "goals", filter: `couple_id=eq.${coupleId}` }, debounced)
          .on("postgres_changes", { event: "*", schema: "public", table: "goal_contributions", filter: `couple_id=eq.${coupleId}` }, debounced)
          .subscribe((s) => {
            if (s === "SUBSCRIBED") {
              if (!first) refresh();
              first = false;
            }
          }),
        supabase
          .channel(`user:${userId}`, { config: { private: true } })
          .on("broadcast", { event: "changed" }, debounced)
          .subscribe(),
      );
    })();
    return () => {
      cancelled = true;
      clearTimeout(t);
      chans.forEach((c) => supabase.removeChannel(c));
    };
  }, [coupleId, userId, qc]);
}

export const firstName = (p: { name: string } | null | undefined, fallback = "Ex-parceiro") =>
  p?.name ? p.name.split(" ")[0]! : fallback;
