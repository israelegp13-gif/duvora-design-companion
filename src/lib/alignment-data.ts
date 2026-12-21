import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { parseAlignmentAnswers, type AlignmentAnswers, type ComparisonPerson } from "@/lib/alignment";
import { useCouple } from "@/lib/data";

export type AlignmentRow = {
  user_id: string;
  answers: AlignmentAnswers;
  current_step: string;
  completed_at: string | null;
  share_consent: boolean;
  consent_at: string | null;
  updated_at: string;
};

export type AlignmentComparison = {
  available: boolean;
  partner_completed: boolean;
  partner_consented: boolean;
  meeting_date: string | null;
  me?: ComparisonPerson;
  partner?: ComparisonPerson;
};

export function useAlignment() {
  const { data: couple } = useCouple();
  return useQuery({
    queryKey: ["alignment", couple?.userId ?? ""],
    enabled: !!couple?.userId,
    queryFn: async (): Promise<AlignmentRow | null> => {
      if (!couple) return null;
      const { data, error } = await supabase.from("couple_alignment").select("*").eq("user_id", couple.userId).maybeSingle();
      if (error) throw error;
      return data ? { ...data, answers: parseAlignmentAnswers(data.answers) } : null;
    },
  });
}

function person(value: unknown, fallback: string): ComparisonPerson {
  const data = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const answers = parseAlignmentAnswers(data);
  const contribution = answers.contribution?.includes("tudo") ? "tudo" : answers.contribution?.slice().sort().join(", ");
  const result: ComparisonPerson = {
    name: typeof data["name"] === "string" && data["name"].trim() ? data["name"].slice(0, 80) : fallback,
  };
  if (answers.accounts) result.accounts = answers.accounts;
  if (contribution !== undefined) result.contribution = contribution;
  if (answers.autonomy) result.autonomy = answers.autonomy;
  if (answers.unexpected) result.unexpected = answers.unexpected;
  if (answers.home) result.home = answers.home;
  return result;
}

export function useAlignmentComparison() {
  const { data: couple } = useCouple();
  return useQuery({
    queryKey: ["alignment-comparison", couple?.userId ?? "", couple?.partner?.id ?? ""],
    enabled: !!couple?.userId && !!couple.partner,
    queryFn: async (): Promise<AlignmentComparison> => {
      const { data, error } = await supabase.rpc("couple_alignment_comparison");
      if (error) throw error;
      const raw = data && typeof data === "object" && !Array.isArray(data) ? data as Record<string, unknown> : {};
      const result: AlignmentComparison = {
        available: raw["available"] === true,
        partner_completed: raw["partner_completed"] === true,
        partner_consented: raw["partner_consented"] === true,
        meeting_date: typeof raw["meeting_date"] === "string" ? raw["meeting_date"] : null,
      };
      if (result.available) {
        result.me = person(raw["me"], "Você");
        result.partner = person(raw["partner"], "Parceiro(a)");
      }
      return result;
    },
  });
}

export async function saveAlignment(input: { userId: string; answers: AlignmentAnswers; currentStep: string; completedAt?: string | null; shareConsent?: boolean }) {
  const completedAt = input.completedAt ?? null;
  const shareConsent = input.shareConsent === true && !!completedAt;
  const { error } = await supabase.from("couple_alignment").upsert({
    user_id: input.userId,
    answers: input.answers,
    current_step: input.currentStep,
    completed_at: completedAt,
    share_consent: shareConsent,
    consent_at: shareConsent ? new Date().toISOString() : null,
  }, { onConflict: "user_id" });
  if (error) throw error;
}
