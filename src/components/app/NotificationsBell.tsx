import { useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { keys, useNotifications } from "@/lib/data";

export function NotificationsBell() {
  const { data = [] } = useNotifications();
  const qc = useQueryClient();
  const unread = data.filter((n) => !n.is_read).length;

  const markAll = async () => {
    const ids = data.filter((n) => !n.is_read).map((n) => n.id);
    if (!ids.length) return;
    await supabase.from("notifications").update({ is_read: true }).in("id", ids);
    qc.invalidateQueries({ queryKey: keys.notif });
  };
  const markOne = async (id: string) => {
    await supabase.from("notifications").update({ is_read: true }).eq("id", id);
    qc.invalidateQueries({ queryKey: keys.notif });
  };

  return (
    <Sheet>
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
          {data.map((n) => (
            <li key={n.id}>
              <button type="button" onClick={() => markOne(n.id)} className={`w-full rounded-[18px] bg-card px-4 py-3 text-left ${n.is_read ? "opacity-70" : ""}`}>
                <div className="flex items-center gap-2">
                  {!n.is_read && <span className="size-2 shrink-0 rounded-full bg-expense-fg" aria-label="Não lida" />}
                  <span className="font-semibold text-foreground">{n.title}</span>
                </div>
                <p className="mt-0.5 text-[15px] text-foreground">{n.message}</p>
                <p className="mt-1 text-xs text-muted-foreground">{new Date(n.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</p>
              </button>
            </li>
          ))}
        </ul>
      </SheetContent>
    </Sheet>
  );
}
