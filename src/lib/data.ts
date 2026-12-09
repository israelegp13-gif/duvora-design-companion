import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tx } from "@/lib/finance";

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
};
export type Notification = { id: string; title: string; message: string; is_read: boolean; created_at: string; type: string; sender_id: string | null };

export const keys = {
  couple: ["couple"] as const,
  categories: ["categories"] as const,
  tx: (c: string) => ["tx", c] as const,
  notif: ["notif"] as const,
  limits: (c: string) => ["limits", c] as const,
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
          .select("id,couple_id,user_id,category_id,description,amount_cents,type,transaction_date,is_recurring,recurrence_type,created_at,updated_at,paid,notes,installment_group_id,installment_number,installment_total")
          .eq("couple_id", coupleId)
          .order("transaction_date", { ascending: false })
          .order("created_at", { ascending: false })
          .range(from, from + 999);
        if (error) throw error;
        all.push(...(data as Transaction[]));
        if (!data || data.length < 1000) break;
      }
      return all;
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

export function useNotifications() {
  return useQuery({
    queryKey: keys.notif,
    queryFn: async () => {
      const { data, error } = await supabase.from("notifications").select("id,title,message,is_read,created_at,type,sender_id").order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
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
      qc.invalidateQueries({ queryKey: keys.notif });
      qc.invalidateQueries({ queryKey: ["limits"] });
      qc.invalidateQueries({ queryKey: keys.categories });
      qc.invalidateQueries({ queryKey: keys.couple });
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
