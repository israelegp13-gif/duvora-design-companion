import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { ChevronRight, Maximize, Moon } from "lucide-react";
import { toast } from "sonner";
import { PersonAvatar } from "@/components/app/Avatar";
import { AddToHomeScreen } from "@/components/app/AddToHomeScreen";
import { Confirm } from "@/components/app/Confirm";
import { PageHeader } from "@/components/app/PageHeader";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { deleteMyAccount } from "@/lib/account.functions";
import { firstName, keys, useCouple } from "@/lib/data";
import { useAppTheme } from "@/components/app/ThemeProvider";

export const Route = createFileRoute("/_authenticated/configuracoes")({
  head: () => ({ meta: [{ title: "Configurações — Duvora" }, { name: "description", content: "Perfil, casal e preferências." }, { property: "og:title", content: "Configurações — Duvora" }, { property: "og:description", content: "Perfil, casal e preferências." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: Settings,
});

function Settings() {
  const { data } = useCouple();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const del = useServerFn(deleteMyAccount);
  const { theme, setTheme } = useAppTheme();
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const syncFullscreen = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", syncFullscreen);
    syncFullscreen();
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };
  const toggleNotify = async (v: boolean) => {
    if (!data) return;
    const { error } = await supabase.from("profiles").update({ notify_enabled: v }).eq("id", data.userId);
    if (error) { toast.error("Não foi possível salvar"); return; }
    qc.invalidateQueries({ queryKey: keys.couple });
  };
  const toggleFullscreen = async (enabled: boolean) => {
    try {
      if (enabled) {
        if (!document.fullscreenEnabled) {
          toast.error("Tela cheia não está disponível neste dispositivo.");
          return;
        }
        await document.documentElement.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      toast.error("Não foi possível alterar a tela cheia.");
    }
  };

  const deleteAccount = async () => {
    try {
      await del();
      await qc.cancelQueries();
      qc.clear();
      await supabase.auth.signOut();
      toast.success("Conta excluída");
      navigate({ to: "/auth", replace: true });
    } catch {
      toast.error("Não foi possível excluir a conta. Tente novamente.");
    }
  };

  const row = "flex min-h-14 items-center justify-between gap-3 px-4";
  return (
    <main className="mx-auto w-full app-w">
      <PageHeader eyebrow="PERFIL" title="Configurações" />
      <section className="mx-5 -mt-5 flex items-center gap-4 rounded-3xl bg-card px-5 py-4 shadow-(--shadow-float) lg:mt-0 lg:max-w-[880px]">
        <PersonAvatar name={data?.me.name} url={data?.me.avatar_url} size={60} />
        <div className="min-w-0">
          <p className="truncate font-serif text-xl text-foreground">{data?.me.name}</p>
          <p className="truncate text-sm text-muted-foreground">{data?.me.email}</p>
        </div>
      </section>

      <div className="lg:columns-2 lg:gap-x-2">
      <h2 className="px-6 pt-5 pb-2 text-[13px] font-semibold tracking-[2px] text-muted-foreground lg:break-after-avoid">CASAL</h2>
      <section className="mx-5 overflow-hidden rounded-3xl bg-card lg:break-inside-avoid">
        <Link to="/casal" className={row}>
          <span className="flex min-w-0 items-center gap-3">
            {data?.partner && <PersonAvatar name={data.partner.name} url={data.partner.avatar_url} size={36} />}
            <span className="min-w-0">
              <span className="block truncate font-semibold text-foreground">{data?.partner ? data.partner.name : "Conectar parceiro"}</span>
              <span className="block text-sm text-muted-foreground">{data?.partner ? "Gerenciar conexão" : "Envie um convite"}</span>
            </span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
        </Link>
      </section>

      <h2 className="px-6 pt-5 pb-2 text-[13px] font-semibold tracking-[2px] text-muted-foreground lg:break-after-avoid">PREFERÊNCIAS</h2>
      <section className="mx-5 divide-y divide-track overflow-hidden rounded-3xl bg-card lg:break-inside-avoid">
        <Link to="/limites" className={row}>
          <span className="min-w-0">
            <span className="block font-semibold text-foreground">Limites por categoria</span>
            <span className="block text-sm text-muted-foreground">Defina tetos mensais para suas despesas</span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
        </Link>
        <label className={row}>
          <span className="flex min-w-0 items-center gap-3">
            <Moon className="size-5 shrink-0 text-brand" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block font-semibold text-foreground">Tema escuro</span>
              <span className="block text-sm text-muted-foreground">{theme === "dark" ? "Ativado neste dispositivo" : "Desativado"}</span>
            </span>
          </span>
          <Switch checked={theme === "dark"} onCheckedChange={(checked) => setTheme(checked ? "dark" : "light")} aria-label="Ativar tema escuro" />
        </label>
        <label className={row}>
          <span className="flex min-w-0 items-center gap-3">
            <Maximize className="size-5 shrink-0 text-brand" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block font-semibold text-foreground">Tela cheia</span>
              <span className="block text-sm text-muted-foreground">{fullscreen ? "Ativada neste dispositivo" : "Desativada"}</span>
            </span>
          </span>
          <Switch checked={fullscreen} onCheckedChange={toggleFullscreen} aria-label="Ativar tela cheia" />
        </label>
        <label className={row}>
          <span>
            <span className="block font-semibold text-foreground">Notificações</span>
            <span className="block text-sm text-muted-foreground">Avisar quando {data?.partner ? firstName(data.partner) : "o parceiro"} registrar algo</span>
          </span>
          <Switch checked={data?.me.notify_enabled ?? true} onCheckedChange={toggleNotify} aria-label="Receber notificações" />
        </label>
      </section>

      <h2 className="px-6 pt-5 pb-2 text-[13px] font-semibold tracking-[2px] text-muted-foreground lg:break-after-avoid">APLICATIVO</h2>
      <AddToHomeScreen />

      <h2 className="px-6 pt-5 pb-2 text-[13px] font-semibold tracking-[2px] text-muted-foreground lg:break-after-avoid">CONTA</h2>
      <section className="mx-5 mb-6 divide-y divide-track overflow-hidden rounded-3xl bg-card lg:break-inside-avoid">
        <Confirm
          title="Sair da conta?"
          description="Você poderá entrar novamente com o Google quando quiser."
          action="Sair"
          onConfirm={signOut}
          trigger={<button type="button" className={`${row} w-full font-semibold text-foreground`}>Encerrar sessão</button>}
        />
        <Confirm
          title="Excluir sua conta?"
          description={
            data?.partner ? (
              <p>Seu perfil será apagado e você sairá do ambiente compartilhado. As movimentações do casal continuam disponíveis para {firstName(data.partner)}, identificadas como “Ex-parceiro”. Essa ação não pode ser desfeita.</p>
            ) : (
              <p>Seu perfil e todas as movimentações do seu ambiente serão apagados. Essa ação não pode ser desfeita.</p>
            )
          }
          action="Excluir conta"
          onConfirm={deleteAccount}
          trigger={<button type="button" className={`${row} w-full font-semibold text-expense-fg`}>Excluir conta</button>}
        />
      </section>
      </div>
    </main>
  );
}
