import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, Clock3, MessageCircleHeart, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AuraConversationDialog } from "@/components/app/AuraConversationDialog";

type HistoryItem = {
  id: string;
  title: string;
  message: string;
  topic: string;
  audience: "couple" | "individual";
  status: "open" | "in_progress" | "completed";
  created_at: string;
};

export function AuraConversationHistory() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { data = [], isLoading } = useQuery({
    queryKey: ["aura-conversation-history"],
    queryFn: async () => {
      const { data, error } = await supabase.from("aura_conversations")
        .select("id,title,message,topic,audience,status,created_at")
        .order("created_at", { ascending: false })
        .limit(8);
      if (error) throw error;
      return data as HistoryItem[];
    },
    staleTime: 20_000,
  });

  if (isLoading || data.length === 0) return null;

  return (
    <section className="mx-5 mt-3 rounded-3xl bg-card p-5 shadow-(--shadow-float) lg:max-w-[880px]" aria-labelledby="aura-history-title">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-income-bg text-income-fg"><MessageCircleHeart className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold tracking-[1.5px] text-brand">AURA · DIÁLOGOS</p>
          <h2 id="aura-history-title" className="mt-1 font-serif text-xl text-foreground">Conversas que aproximam</h2>
          <p className="mt-1 text-sm text-muted-foreground">Retomem reflexões e acompanhem os combinados construídos juntos.</p>
        </div>
      </div>
      <div className="mt-4 grid gap-2">
        {data.map((item) => {
          const completed = item.status === "completed";
          return (
            <article key={item.id} className="flex items-center gap-3 rounded-2xl border border-border/70 bg-cream/60 p-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-card text-brand">
                {completed ? <CheckCircle2 className="size-4" /> : item.audience === "individual" ? <Sparkles className="size-4" /> : <Clock3 className="size-4" />}
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-sm font-semibold text-foreground">{item.title}</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">{item.topic} · {completed ? "Concluída" : "Em andamento"}</p>
              </div>
              <button type="button" onClick={() => setSelectedId(item.id)} className="inline-flex min-h-9 shrink-0 items-center gap-1 text-xs font-bold text-brand">
                {completed ? "Ver" : "Retomar"} <ArrowRight className="size-3.5" />
              </button>
            </article>
          );
        })}
      </div>
      <AuraConversationDialog conversationId={selectedId} open={!!selectedId} onOpenChange={(open) => { if (!open) setSelectedId(null); }} onConversationCreated={setSelectedId} />
    </section>
  );
}
