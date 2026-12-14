import { createFileRoute, Outlet, redirect, useRouterState } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { BottomNav } from "@/components/app/BottomNav";
import { AuraAutomation } from "@/components/app/AuraAutomation";
import { DesktopSidebar } from "@/components/app/DesktopSidebar";
import { useCouple, useLiveSync } from "@/lib/data";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
  },
  component: Layout,
});

function Layout() {
  const { data } = useCouple();
  useLiveSync(data?.coupleId, data?.userId);
  return (
    <div className="min-h-screen bg-cream pb-[76px] lg:pb-0 lg:pl-60">
      <div key={useRouterState({ select: (r) => r.location.pathname })} className="animate-fade-in"><Outlet /></div>
      <AuraAutomation />
      <BottomNav />
      <DesktopSidebar />
    </div>
  );
}
