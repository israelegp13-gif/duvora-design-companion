import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { CategoryIcon } from "@/components/app/CategoryIcon";
import { categoryColors, categoryIcons, categoryCreationSchema } from "@/lib/category-creation";
import { keys } from "@/lib/data";
import { maskMoney, parseMoney } from "@/lib/finance";
import { supabase } from "@/integrations/supabase/client";

export function CreateCategorySheet({ open, onOpenChange, coupleId }: { open: boolean; onOpenChange: (open: boolean) => void; coupleId: string | undefined }) {
  return <Sheet open={open} onOpenChange={onOpenChange}>
    <SheetContent side="bottom" className="mx-auto max-h-[92dvh] max-w-[480px] overflow-y-auto rounded-t-[32px] border-0 bg-cream px-5 pb-[calc(env(safe-area-inset-bottom)+20px)]">
      {open && <CategoryForm coupleId={coupleId} onClose={() => onOpenChange(false)} />}
    </SheetContent>
  </Sheet>;
}

function CategoryForm({ coupleId, onClose }: { coupleId: string | undefined; onClose: () => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [type, setType] = useState<"expense" | "income">("expense");
  const [color, setColor] = useState<string>(categoryColors[0].value);
  const [icon, setIcon] = useState<string>(categoryIcons[0].path);
  const [limit, setLimit] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const requestId = useRef<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lock.current || !coupleId) return;
    const parsed = categoryCreationSchema.safeParse({ name, type, color, icon, limitCents: type === "expense" && limit ? parseMoney(limit) : 0 });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Confira os campos"); return; }
    lock.current = true;
    setBusy(true);
    setError("");
    requestId.current ??= crypto.randomUUID();
    try {
      const v = parsed.data;
      const { error: saveError } = await supabase.rpc("create_couple_category", { p_id: requestId.current, p_name: v.name, p_type: v.type, p_color: v.color, p_icon: v.icon, p_limit_cents: v.limitCents });
      if (saveError) throw saveError;
      await Promise.all([qc.invalidateQueries({ queryKey: keys.categories }), qc.invalidateQueries({ queryKey: keys.limits(coupleId) })]);
      toast.success(v.limitCents ? "Categoria e limite criados" : "Categoria criada");
      onClose();
    } catch {
      await qc.invalidateQueries({ queryKey: keys.categories });
      setError("Não foi possível confirmar o salvamento. Tente salvar novamente; a categoria não será duplicada.");
    } finally { lock.current = false; setBusy(false); }
  };
  return <form onSubmit={submit} className="flex flex-col gap-4">
    <SheetHeader className="p-0 pt-2 text-center">
      <SheetTitle className="font-serif text-2xl font-normal text-brand">Nova categoria</SheetTitle>
      <SheetDescription>Uma categoria para as finanças de vocês.</SheetDescription>
    </SheetHeader>
    <div className="flex min-h-16 items-center justify-center gap-3" aria-live="polite">
      <CategoryIcon color={color} path={icon} size={48} />
      <span className="max-w-[240px] break-words font-serif text-xl text-brand">{name.trim() || "Nova categoria"}</span>
    </div>
    <fieldset disabled={busy} className="flex min-w-0 flex-col gap-4">
      <div className="space-y-2"><Label htmlFor="category-name">Nome</Label><Input id="category-name" autoFocus required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Pets" aria-describedby={error ? "category-error" : undefined} /></div>
      <fieldset><legend className="mb-2 text-sm font-medium">Tipo</legend><div className="grid grid-cols-2 gap-2">
        {(["expense", "income"] as const).map((t) => <Button key={t} type="button" variant="ghost" aria-pressed={type === t} onClick={() => { setType(t); if (t === "income") setLimit(""); }} className={`rounded-full ${type === t ? "bg-brand text-primary-foreground hover:bg-brand/90 hover:text-primary-foreground" : "bg-card text-foreground"}`}>{t === "expense" ? "Despesa" : "Receita"}</Button>)}
      </div></fieldset>
      <fieldset><legend className="mb-2 text-sm font-medium">Cor</legend><div className="flex flex-wrap gap-2">
        {categoryColors.map((c) => <Button key={c.value} type="button" variant="ghost" size="icon" title={c.name} aria-label={c.name} aria-pressed={color === c.value} onClick={() => setColor(c.value)} className="size-11 rounded-full border-2 border-transparent focus-visible:ring-brand" style={{ backgroundColor: c.value }}>{color === c.value && <Check className="text-primary-foreground" />}</Button>)}
      </div></fieldset>
      <fieldset><legend className="mb-2 text-sm font-medium">Ícone</legend><div className="grid grid-cols-6 gap-1">
        {categoryIcons.map((i) => <Button key={i.name} type="button" variant="ghost" title={i.name} aria-label={`Ícone ${i.name}`} aria-pressed={icon === i.path} onClick={() => setIcon(i.path)} className={`h-12 min-w-0 rounded-xl px-0 ${icon === i.path ? "bg-brand-soft ring-2 ring-brand" : "bg-card"}`}><CategoryIcon color={color} path={i.path} size={32} /></Button>)}
      </div></fieldset>
      {type === "expense" && <div className="space-y-2"><Label htmlFor="category-limit">Limite mensal (opcional)</Label><Input id="category-limit" inputMode="decimal" maxLength={20} value={limit} onChange={(e) => setLimit(maskMoney(e.target.value))} placeholder="R$ 0,00" aria-describedby="category-limit-help" /><p id="category-limit-help" className="text-sm text-muted-foreground">Deixe vazio ou zero para manter sem limite.</p></div>}
    </fieldset>
    {error && <p id="category-error" role="alert" className="text-sm text-expense-fg">{error}</p>}
    <Button type="submit" disabled={busy || !coupleId} className="min-h-14 rounded-2xl bg-brand text-base font-bold text-primary-foreground hover:bg-brand/90">{busy && <LoaderCircle className="animate-spin motion-reduce:animate-none" />}{busy ? "Salvando..." : "Salvar categoria"}</Button>
  </form>;
}