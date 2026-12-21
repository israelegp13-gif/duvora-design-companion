import { createFileRoute, Outlet, redirect, useRouterState } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { BottomNav } from "@/components/app/BottomNav";
import { AuraAutomation } from "@/components/app/AuraAutomation";
import { DesktopSidebar } from "@/components/app/DesktopSidebar";
import { WelcomeSplash } from "@/components/app/WelcomeSplash";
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
  const [showWelcome, setShowWelcome] = useState(true);
  const finishWelcome = useCallback(() => setShowWelcome(false), []);
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const isAlignmentPage = pathname === "/casal/alinhamento";
  useLiveSync(data?.coupleId, data?.userId);

  return (
    <div className={isAlignmentPage ? "min-h-[100dvh] bg-cream" : "min-h-screen bg-cream pb-[76px] lg:pb-0 lg:pl-60"}>
      <div key={pathname} className="animate-fade-in"><Outlet /></div>
      {!isAlignmentPage && (
        <>
          <AuraAutomation />
          <BottomNav />
          <DesktopSidebar />
        </>
      )}
      {showWelcome && <WelcomeSplash onComplete={finishWelcome} />}
    </div>
  );
}
