import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export function InviteShare() {
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const link = code ? `${window.location.origin}/convite/${code}` : "";

  const generate = async () => {
    setBusy(true);
    const { data, error } = await supabase.rpc("create_invitation");
    setBusy(false);
    if (error) { toast.error(error.message || "Não foi possível gerar o convite"); return; }
    setCode(data as string);
  };
  const copy = async () => {
    await navigator.clipboard.writeText(link);
    toast.success("Link copiado");
  };
  const share = async () => {
    const text = `Vamos organizar nossas finanças juntos no Duvora? Use o código ${code} ou abra:`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Convite Duvora", text, url: link });
      } catch {
        /* cancelled */
      }
    } else copy();
  };

  if (!code)
    return (
      <button type="button" onClick={generate} disabled={busy} className="min-h-12 w-full rounded-2xl bg-brand text-base font-bold text-primary-foreground disabled:opacity-60">
        {busy ? "Gerando..." : "Gerar convite"}
      </button>
    );
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-2xl bg-cream px-4 py-3 text-center">
        <p className="text-xs font-semibold tracking-[2px] text-muted-foreground">CÓDIGO DO CONVITE</p>
        <p className="font-serif text-[32px] tracking-[4px] text-brand">{code}</p>
        <p className="text-xs text-muted-foreground">Válido por 7 dias e para uma única pessoa.</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={copy} className="min-h-12 rounded-2xl border-2 border-brand text-[15px] font-bold text-brand">Copiar link</button>
        <button type="button" onClick={share} className="min-h-12 rounded-2xl bg-brand text-[15px] font-bold text-primary-foreground">Compartilhar</button>
      </div>
    </div>
  );
}
