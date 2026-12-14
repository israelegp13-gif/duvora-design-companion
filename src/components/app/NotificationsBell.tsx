import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Bell, BellRing, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { PersonAvatar } from "@/components/app/Avatar";
import { AuraConversationDialog } from "@/components/app/AuraConversationDialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { keys, useCouple, useNotifications } from "@/lib/data";

export function NotificationsBell() {
  const { data = [] } = useNotifications();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedConversation, setSelectedConversation] = useState<string | null>(null);
  const { data: couple } = useCouple();
  const qc = useQueryClient();
  const unread = data.filter((n) => !n.is_read).length;

  const markAll = async () => {
    const ids = data.filter((n) => !n.is_read).map((n) => n.id);
    if (!ids.length) return;
    const { error } = await supabase.from("notifications").update({ is_read: true }).in("id", ids);
    if (error) {
      toast.error("Não foi possível atualizar as notificações. Tente novamente.");
      return;
    }
    qc.invalidateQueries({ queryKey: keys.notif });
  };
  const markOne = async (id: string) => {
    const { error } = await supabase.from("notifications").update({ is_read: true }).eq("id", id);
    if (error) {
      toast.error("Não foi possível atualizar esta notificação. Tente novamente.");
      return;
    }
    qc.invalidateQueries({ queryKey: keys.notif });
  };

  return (
    <>
    <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
      <SheetTrigger asChild>
        <button type="button" aria-label={unread ? `Notificações, ${unread} não lidas` : "Notificações"} className="relative flex size-11 items-center justify-center rounded-full text-primary-foreground hover:bg-white/10">
          <Bell className="size-6" />
          {unread > 0 && (
            <span className="absolute top-1.5 right-1.5 flex min-w-[18px] items-center justify-center rounded-full bg-brand-mint px-1 text-[11px] font-bold text-brand">{unread > 9 ? "9+" : unread}</span>
          )}
        </button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full max-w-[420px] bg-cream sm:max-w-[420px]">
        <SheetHeader>
          <SheetTitle className="font-serif text-2xl font-normal text-brand">Notificações</SheetTitle>
        </SheetHeader>
        <div className="flex items-center justify-end px-4">
          <button type="button" onClick={markAll} disabled={!unread} className="min-h-10 text-sm font-semibold text-brand disabled:text-muted-foreground">
            Marcar todas como lidas
          </button>
        </div>
        <ul className="flex flex-col gap-2 overflow-y-auto px-4 pb-6">
          {data.length === 0 && <li className="rounded-[18px] bg-card p-4 text-center text-muted-foreground">Nenhuma notificação por enquanto.</li>}
          {data.map((n) => {
            const sender = n.sender_id && couple
              ? n.sender_id === couple.partner?.id
                ? couple.partner
                : n.sender_id === couple.me.id
                  ? couple.me
                  : null
              : null;
            return (
              <li key={n.id}>
                <div className={`flex items-start gap-3 rounded-[18px] bg-card px-4 py-3 transition-colors ${n.is_read ? "opacity-75" : ""}`}>
                  {n.type === "aura_conversation" ? (
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-income-bg text-income-fg" aria-label="Notificação da Aura">
                      <Sparkles className="size-5" aria-hidden="true" />
                    </span>
                  ) : sender ? (
                    <PersonAvatar name={sender.name} url={sender.avatar_url} size={40} />
                  ) : (
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand" aria-label="Notificação do Duvora">
                      <BellRing className="size-5" aria-hidden="true" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start gap-2">
                      {!n.is_read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-expense-fg" aria-label="Não lida" />}
                      <span className="font-semibold text-foreground">{n.title}</span>{n.type === "aura_conversation" && <span className="rounded-full bg-income-bg px-2 py-0.5 text-[9px] font-bold tracking-wide text-income-fg">AURA</span>}
                    </span>
                    <span className="mt-0.5 block text-[15px] text-foreground">{n.message}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {sender && <span>{sender.name} · </span>}
                      {new Date(n.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                    </span>
                    {n.type === "aura_conversation" && n.related_entity_type === "aura_conversation" && n.related_entity_id ? (
                      <button
                        type="button"
                        onClick={() => {
                          void markOne(n.id);
                          setSheetOpen(false);
                          setSelectedConversation(n.related_entity_id);
                        }}
                        className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl bg-brand px-3.5 text-xs font-bold text-primary-foreground transition-colors hover:bg-brand/90"
                      >
                        Conversar sobre isso
                      </button>
                    ) : (
                      <button type="button" onClick={() => void markOne(n.id)} className="mt-2 min-h-8 text-xs font-semibold text-brand">
                        Marcar como lida
                      </button>
                    )}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </SheetContent>
    </Sheet>
    <AuraConversationDialog
      conversationId={selectedConversation}
      open={!!selectedConversation}
      onOpenChange={(open) => { if (!open) setSelectedConversation(null); }}
      onConversationCreated={setSelectedConversation}
    />
    </>
  );
}
