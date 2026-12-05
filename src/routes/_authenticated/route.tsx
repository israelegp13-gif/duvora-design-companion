import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { BottomNav } from "@/components/app/BottomNav";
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
    <div className="min-h-screen bg-cream pb-[76px]">
      <Outlet />
      <BottomNav />
    </div>
  );
}
