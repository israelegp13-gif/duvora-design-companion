import { useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, LoaderCircle, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [iconSearch, setIconSearch] = useState("");
  const [limit, setLimit] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const requestId = useRef<string | null>(null);
  const selectedIcon = categoryIcons.find((item) => item.path === icon) ?? categoryIcons[0];
  const filteredIcons = useMemo(() => {
    const term = iconSearch.trim().toLocaleLowerCase("pt-BR");
    return categoryIcons.filter((item) => !term || item.name.toLocaleLowerCase("pt-BR").includes(term));
  }, [iconSearch]);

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

  return <>
    <form onSubmit={submit} className="flex flex-col gap-4">
      <SheetHeader className="p-0 pt-2 text-center">
        <SheetTitle className="font-serif text-2xl font-normal text-brand">Nova categoria</SheetTitle>
        <SheetDescription>Uma categoria para as finanças de vocês.</SheetDescription>
      </SheetHeader>
      <div className="flex min-h-16 items-center justify-center gap-3" aria-live="polite">
        <CategoryIcon color={color} path={icon} size={48} />
        <span className="max-w-[240px] break-words font-serif text-xl text-brand">{name.trim() || "Nova categoria"}</span>
      </div>
      <div className="space-y-2"><Label htmlFor="category-name">Nome</Label><Input id="category-name" autoFocus required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Pets" aria-describedby={error ? "category-error" : undefined} /></div>
      <fieldset disabled={busy} className="flex min-w-0 flex-col gap-4">
        <div><legend className="mb-2 text-sm font-medium">Tipo</legend><div className="grid grid-cols-2 gap-2">
          {(["expense", "income"] as const).map((t) => <Button key={t} type="button" variant="ghost" aria-pressed={type === t} onClick={() => { setType(t); if (t === "income") setLimit(""); }} className={`rounded-full ${type === t ? "bg-brand text-primary-foreground hover:bg-brand/90 hover:text-primary-foreground" : "bg-card text-foreground"}`}>{t === "expense" ? "Despesa" : "Receita"}</Button>)}
        </div></div>
        <fieldset><legend className="mb-2 text-sm font-medium">Cor</legend><div className="flex flex-wrap gap-2">
          {categoryColors.map((c) => <Button key={c.value} type="button" variant="ghost" size="icon" title={c.name} aria-label={c.name} aria-pressed={color === c.value} onClick={() => setColor(c.value)} className="size-11 rounded-full border-2 border-transparent focus-visible:ring-brand" style={{ backgroundColor: c.value }}>{color === c.value && <Check className="text-primary-foreground" />}</Button>)}
        </div></fieldset>
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2"><Label>Ícone</Label><span className="text-xs text-muted-foreground">{categoryIcons.length} opções</span></div>
          <button type="button" aria-haspopup="dialog" aria-expanded={iconPickerOpen} onClick={() => { setIconSearch(""); setIconPickerOpen(true); }} className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-brand/15 bg-card px-3 text-left transition-colors hover:bg-brand/5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50">
            <CategoryIcon color={color} path={icon} size={40} />
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-foreground">{selectedIcon.name}</span><span className="block text-xs text-muted-foreground">Toque para escolher entre todos os ícones</span></span>
            <span className="text-sm font-semibold text-brand">Explorar</span>
          </button>
        </div>
        {type === "expense" && <div className="space-y-2"><Label htmlFor="category-limit">Limite mensal (opcional)</Label><Input id="category-limit" inputMode="decimal" maxLength={20} value={limit} onChange={(e) => setLimit(maskMoney(e.target.value))} placeholder="R$ 0,00" aria-describedby="category-limit-help" /><p id="category-limit-help" className="text-sm text-muted-foreground">Deixe vazio ou zero para manter sem limite.</p></div>}
      </fieldset>
      {error && <p id="category-error" role="alert" className="text-sm text-expense-fg">{error}</p>}
      <Button type="submit" disabled={busy || !coupleId} className="min-h-14 rounded-2xl bg-brand text-base font-bold text-primary-foreground hover:bg-brand/90">{busy && <LoaderCircle className="animate-spin motion-reduce:animate-none" />}{busy ? "Salvando..." : "Salvar categoria"}</Button>
    </form>

    <Dialog open={iconPickerOpen} onOpenChange={setIconPickerOpen}>
      <DialogContent className="flex max-h-[82dvh] flex-col overflow-hidden rounded-[28px] border-0 bg-cream p-4 sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl font-normal text-brand">Escolher ícone</DialogTitle>
          <DialogDescription>Encontre o símbolo que melhor representa esta categoria.</DialogDescription>
        </DialogHeader>
        <div className="relative shrink-0">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input autoFocus value={iconSearch} onChange={(e) => setIconSearch(e.target.value)} placeholder="Buscar ícone..." aria-label="Buscar ícones" className="h-11 rounded-xl bg-card pl-9" />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
            {filteredIcons.map((item) => <button key={item.name} type="button" aria-pressed={icon === item.path} onClick={() => { setIcon(item.path); setIconPickerOpen(false); }} className={`flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-2xl border-2 px-1 py-2 transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/50 ${icon === item.path ? "border-brand bg-brand/10" : "border-transparent bg-card hover:bg-brand/5"}`}>
              <CategoryIcon color={color} path={item.path} size={42} />
              <span className="max-w-full truncate text-center text-[11px] font-semibold text-foreground">{item.name}</span>
            </button>)}
          </div>
          {filteredIcons.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Nenhum ícone encontrado.</p>}
        </div>
        <Button type="button" variant="outline" onClick={() => setIconPickerOpen(false)} className="min-h-11 shrink-0 rounded-xl border-brand/20 bg-card">Fechar</Button>
      </DialogContent>
    </Dialog>
  </>;
}
