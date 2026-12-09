import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, Trash2, Plus, Pencil, Check } from "lucide-react";
import { toast } from "sonner";
import { CategoryIcon } from "@/components/app/CategoryIcon";
import { CreateCategorySheet } from "@/components/app/CreateCategorySheet";
import { LimitSlider, toneColor, useTween } from "@/components/app/LimitSlider";
import { PageHeader } from "@/components/app/PageHeader";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { keys, useCategories, useCouple, useLimits, useTransactions, type Category } from "@/lib/data";
import { brl, limitStatus, monthInfo, monthPace, recentAverage, sliderScale, snapCents, spentInPastMonth, spentThisMonth, tightness, todayISO, parseMoney, type LimitStatus } from "@/lib/finance";

export const Route = createFileRoute("/_authenticated/limites")({
  head: () => ({ meta: [{ title: "Limites por categoria — Duvora" }, { name: "description", content: "Defina tetos mensais para as despesas do casal." }, { property: "og:title", content: "Limites por categoria — Duvora" }, { property: "og:description", content: "Defina tetos mensais para as despesas do casal." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: LimitsPage,
});

const BADGE: Record<LimitStatus, { label: string; cls: string }> = {
  none: { label: "Sem limite", cls: "bg-track text-muted-foreground" },
  ok: { label: "Dentro", cls: "bg-income-bg text-income-fg" },
  warn: { label: "Atenção", cls: "bg-warn-bg text-warn-fg animate-breathe" },
  over: { label: "Acima", cls: "bg-expense-bg text-expense-fg" },
};
const BAR: Record<LimitStatus, string> = { none: "bg-track", ok: "bg-ok", warn: "bg-warn", over: "bg-terracotta" };

type Row = { cat: Category; spent: number; avg: number; last: number; limit: number | null; status: LimitStatus };
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function LimitsPage() {
  const { data: couple } = useCouple();
  const { data: cats = [], isPending: pendingCats, error: catsError } = useCategories();
  const { data: txs = [], isPending: pendingTx, error: txError } = useTransactions(couple?.coupleId);
  const { data: limits = [], isPending: pendingLimits, error: limitsError } = useLimits(couple?.coupleId);
  const [editing, setEditing] = useState<Row | null>(null);
  const [creating, setCreating] = useState(false);
  const today = todayISO();
  const m = monthInfo(today);

  const rows: Row[] = useMemo(() => {
    const lm = new Map(limits.map((l) => [l.category_id, l.limit_cents]));
    return cats.filter((c) => c.type === "expense").map((cat) => {
      const spent = spentThisMonth(txs, cat.id, today);
      const limit = lm.get(cat.id) ?? null;
      return { cat, spent, avg: recentAverage(txs, cat.id, today), last: spentInPastMonth(txs, cat.id, today, 1), limit, status: limitStatus(spent, limit) };
    }).sort((a, b) => Number(!!b.limit) - Number(!!a.limit) || b.spent - a.spent);
  }, [cats, txs, limits, today]);

  const set = rows.filter((r) => r.limit);
  const count = { ok: set.filter((r) => r.status === "ok").length, warn: set.filter((r) => r.status === "warn").length, over: set.filter((r) => r.status === "over").length };
  const left = m.toMonthEnd === 0 ? "Hoje é o último dia do mês." : `Faltam ${plural(m.toMonthEnd, "dia", "dias")} para virar o mês.`;
  const parts = [
    count.ok && `${plural(count.ok, "categoria continua", "categorias continuam")} no verde`,
    count.warn && `${count.warn} ${count.warn === 1 ? "pede" : "pedem"} cautela`,
    count.over && `${count.over} já ${count.over === 1 ? "passou" : "passaram"} do teto`,
  ].filter(Boolean) as string[];
  const diag = set.length ? `${left} ${parts.join(parts.length > 2 ? ", " : " e ").replace(/, ([^,]*)$/, " e $1")}.` : `${left} Definam um teto para o Duvora avisar antes de passar.`;

  return (
    <main className="mx-auto w-full max-w-[480px] pb-24">
      <PageHeader eyebrow="PREFERÊNCIAS" title="Limites por categoria">
        <Link to="/configuracoes" aria-label="Voltar para Configurações" className="absolute top-3 left-3 flex size-11 items-center justify-center rounded-full text-primary-foreground hover:bg-brand-soft/10">
          <ChevronLeft className="size-6" />
        </Link>
        <p className="max-w-[300px] text-center text-sm text-brand-soft">Defina quanto vocês querem gastar em cada categoria. O Duvora avisa antes de passar.</p>
      </PageHeader>

      <section className="mx-5 -mt-5 rounded-3xl bg-card px-5 py-5 shadow-(--shadow-float) animate-rise">
        <div className="flex items-baseline justify-between gap-3">
          <p className="font-serif text-2xl text-foreground">{plural(set.length, "limite definido", "limites definidos")}</p>
          <span className="shrink-0 text-sm text-muted-foreground">{m.daysLeft === 1 ? "último dia" : `${m.daysLeft} dias restantes`}</span>
        </div>
        <div className="mt-3 flex h-2.5 gap-1 overflow-hidden rounded-full bg-track" aria-hidden="true">
          {(["ok", "warn", "over"] as const).map((k, i) => count[k] > 0 && (
            <span key={k} className={`${BAR[k]} origin-left rounded-full animate-fill`} style={{ flexGrow: count[k], animationDelay: `${i * 150}ms` }} />
          ))}
        </div>
        <div className="mt-3 flex gap-4 text-sm">
          <Legend cls="bg-ok" label={`${count.ok} dentro`} />
          <Legend cls="bg-warn" label={`${count.warn} em atenção`} />
          <Legend cls="bg-terracotta" label={`${count.over} acima`} />
        </div>
        <p className="mt-3 text-[15px] text-foreground">{diag}</p>
      </section>

      {(catsError || txError || limitsError) && <p role="alert" className="px-5 pt-4 text-expense-fg">Não foi possível carregar seus limites. <Button variant="link" onClick={() => { void window.location.reload(); }}>Tentar novamente</Button></p>}
      {(pendingCats || pendingTx || pendingLimits) && <p role="status" className="px-5 pt-4 text-muted-foreground">Carregando seus limites...</p>}
      <ul className="mt-4 flex flex-col gap-3 px-5">
        {rows.map((r, i) => (
          <li key={r.cat.id} className="animate-rise" style={{ animationDelay: `${120 + i * 50}ms` }}>
            <LimitCard row={r} today={today} onOpen={() => setEditing(r)} />
          </li>
        ))}
      </ul>

      {!pendingCats && !catsError && rows.length === 0 && <p className="px-5 py-6 text-center text-muted-foreground">Nenhuma categoria de despesa ainda.</p>}
      {createPortal(
        <div
          className="pointer-events-none fixed inset-x-0 z-50 mx-auto w-full max-w-[480px] px-4"
          style={{ bottom: "calc(72px + env(safe-area-inset-bottom))" }}
        >
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Nova categoria"
            title="Nova categoria"
            aria-haspopup="dialog"
            aria-expanded={creating}
            disabled={!couple}
            onClick={() => setCreating(true)}
            className="pointer-events-auto ml-auto flex size-14 rounded-full bg-brand-mint text-brand shadow-(--shadow-fab) transition-transform duration-150 hover:bg-brand-mint hover:scale-[1.02] active:scale-[0.96] motion-reduce:transition-none motion-reduce:hover:scale-100 motion-reduce:active:scale-100"
          >
            <Plus className="size-[22px]" />
          </Button>
        </div>,
        document.body,
      )}
      <CreateCategorySheet open={creating} onOpenChange={setCreating} coupleId={couple?.coupleId} />

      <LimitSheet row={editing} coupleId={couple?.coupleId} today={today} onClose={() => setEditing(null)} />
    </main>
  );
}

function Legend({ cls, label }: { cls: string; label: string }) {
  return <span className="flex items-center gap-1.5 text-muted-foreground"><span className={`size-2.5 rounded-full ${cls}`} />{label}</span>;
}

function LimitCard({ row, today, onOpen }: { row: Row; today: string; onOpen: () => void }) {
  const { cat, spent, limit, status } = row;
  const pct = limit ? spent / limit : 0;
  const pace = limit ? monthPace(spent, limit, today) : null;
  return (
    <Button variant="ghost" type="button" onClick={onOpen} className="block h-auto whitespace-normal w-full rounded-3xl bg-card px-4 py-4 text-left transition-transform active:scale-[0.98]">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
        <CategoryIcon color={cat.color} path={cat.icon} size={40} />
        <span className="truncate font-semibold text-foreground">{cat.name}</span>
        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${BADGE[status].cls}`}>{BADGE[status].label}</span>
      </div>
      {limit ? (
        <>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-track">
            <div className={`h-full origin-left rounded-full animate-fill ${BAR[status]}`} style={{ width: `${Math.min(100, pct * 100)}%` }} />
          </div>
          <p className="mt-2 text-sm text-foreground">
            <span className="font-semibold">{brl(spent)}</span> de {brl(limit)} <span className="text-muted-foreground">({Math.round(pct * 100)}%)</span>
          </p>
          {pace && (
            <p className="mt-0.5 text-sm text-muted-foreground">
              {status === "over"
                ? `Passou ${brl(spent - limit)} do teto este mês.`
                : pace.overBy > 0
                  ? `No ritmo de agora, passa em ${brl(pace.overBy)}. Ainda cabem ${brl(pace.perDay)} por dia.`
                  : `No ritmo de agora, fecha em ${brl(pace.projected)}. Cabem ${brl(pace.perDay)} por dia.`}
            </p>
          )}
        </>
      ) : (
        <p className="mt-2 flex items-center justify-between gap-2 text-sm">
          <span className="text-muted-foreground">Gasto no mês: <span className="font-semibold text-foreground">{brl(spent)}</span></span>
          <span className="font-semibold text-brand">Toque para definir</span>
        </p>
      )}
    </Button>
  );
}

function LimitSheet({ row, coupleId, today, onClose }: { row: Row | null; coupleId: string | undefined; today: string; onClose: () => void }) {
  return (
    <Sheet open={!!row} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className="mx-auto max-h-[92dvh] overflow-y-auto max-w-[480px] rounded-t-[32px] border-0 bg-cream px-5 pb-[calc(env(safe-area-inset-bottom)+20px)]">
        {row && <Editor key={row.cat.id} row={row} coupleId={coupleId} today={today} onClose={onClose} />}
      </SheetContent>
    </Sheet>
  );
}

function Editor({ row, coupleId, today, onClose }: { row: Row; coupleId: string | undefined; today: string; onClose: () => void }) {
  const qc = useQueryClient();
  const { cat, spent, avg, last } = row;
  const start = row.limit ?? snapCents(Math.max(avg, spent) || 100000);
  const [value, setValue] = useState(start);
  const [busy, setBusy] = useState(false);
  const [scale, setScale] = useState(() => sliderScale(avg, spent, start));
  const { mid, max } = scale;
  const [manual, setManual] = useState(false);
  const [typed, setTyped] = useState("");
  const setAmount = (next: number) => {
    const v = Math.min(100000000000, next);
    if (v > max) setScale(sliderScale(avg, spent, v));
    setValue(v);
  };
  const applyTyped = () => {
    const cents = parseMoney(typed);
    if (!cents || cents < 1000) { toast.error("Informe um limite de pelo menos R$ 10"); return; }
    setAmount(cents);
    setManual(false);
  };
  const shown = useTween(value);
  const m = monthInfo(today);
  const ref = Math.max(avg, spent);
  const color = toneColor(tightness(ref, value));
  const perDay = Math.max(0, Math.floor((value - spent) / m.daysLeft));
  const under = value < spent;

  const refresh = () => qc.invalidateQueries({ queryKey: keys.limits(coupleId ?? "") });
  const save = async () => {
    if (!coupleId) return;
    setBusy(true);
    const { error } = await supabase.from("category_limits").upsert({ couple_id: coupleId, category_id: cat.id, limit_cents: value }, { onConflict: "couple_id,category_id" });
    setBusy(false);
    if (error) { toast.error("Não foi possível salvar o limite"); return; }
    toast.success(`Teto de ${cat.name}: ${brl(value)}/mês`);
    refresh();
    onClose();
  };
  const remove = async () => {
    if (!coupleId) return;
    setBusy(true);
    const { error } = await supabase.from("category_limits").delete().eq("couple_id", coupleId).eq("category_id", cat.id);
    setBusy(false);
    if (error) { toast.error("Não foi possível remover o limite"); return; }
    toast.success(`${cat.name} ficou sem limite`);
    refresh();
    onClose();
  };
  const chip = "min-h-10 rounded-full bg-card px-4 text-sm font-semibold text-foreground transition-transform active:scale-95 disabled:opacity-50";

  return (
    <div className="flex flex-col">
      <SheetHeader className="items-center gap-2 p-0 pt-2 text-center">
        <CategoryIcon color={cat.color} path={cat.icon} size={48} />
        <SheetTitle className="font-serif text-2xl font-normal text-brand">{cat.name}</SheetTitle>
        <SheetDescription>Teto mensal para o casal</SheetDescription>
      </SheetHeader>

      <p className={`mt-4 text-center font-serif leading-none tabular-nums transition-colors duration-300 ${shown >= 100000000 ? "text-2xl" : shown >= 10000000 ? "text-[32px]" : "text-[44px]"}`} style={{ color }} aria-live="polite">{brl(shown)}</p>
      <div className="mt-1 flex items-center justify-center gap-2">
        <p className="text-center text-sm text-muted-foreground">por mês</p>
        <Button type="button" variant="ghost" size="icon" title="Digitar valor" aria-label="Digitar valor" onClick={() => { setTyped((value / 100).toFixed(2).replace(".", ",")); setManual(!manual); }}><Pencil /></Button>
      </div>
      {manual && <form onSubmit={(e) => { e.preventDefault(); applyTyped(); }} className="mt-2 flex gap-2">
        <Input autoFocus aria-label="Valor do limite em reais" inputMode="decimal" value={typed} onChange={(e) => setTyped(e.target.value)} />
        <Button type="submit" variant="outline" size="icon" title="Confirmar valor" aria-label="Confirmar valor"><Check /></Button>
      </form>}

      <LimitSlider value={value} max={max} mid={mid} marker={avg || undefined} color={color} label={`Limite de ${cat.name}`} onChange={setValue} />

      <div className="flex flex-wrap justify-center gap-2">
        <Button variant="ghost" type="button" className={chip} onClick={() => setAmount(value + 10000)}><Plus /> R$ 100</Button>
        <Button variant="ghost" type="button" className={chip} onClick={() => setAmount(value + 50000)}><Plus /> R$ 500</Button>
        {last > 0 && <Button variant="ghost" type="button" className={chip} onClick={() => setAmount(last)}>Mesmo do mês passado</Button>}
      </div>

      <div key={under ? "u" : "o"} className={`mt-4 rounded-2xl px-4 py-3 text-sm ${under ? "bg-expense-bg text-expense-fg animate-nudge" : "bg-card text-foreground"}`}>
        {under
          ? `Atenção: o casal já gastou ${brl(spent)} este mês nesta categoria.`
          : `Com esse teto, vocês podem gastar até ${brl(perDay)}/dia até o dia ${m.daysInMonth}.`}
        {avg > 0 && !under && <span className="block text-muted-foreground">Média recente: {brl(avg)} por mês.</span>}
      </div>

      <Button variant="ghost" type="button" onClick={save} disabled={busy || !coupleId} className="mt-4 min-h-14 rounded-2xl bg-brand text-base font-bold text-primary-foreground hover:bg-brand/90 hover:text-primary-foreground transition-transform active:scale-95 disabled:opacity-60">
        {busy ? "Salvando..." : "Salvar limite"}
      </Button>
      {row.limit ? (
        <Button variant="ghost" type="button" onClick={remove} disabled={busy} className="mt-2 flex min-h-12 items-center justify-center gap-2 text-sm font-semibold text-expense-fg">
          <Trash2 className="size-4" /> Remover limite (sem limite)
        </Button>
      ) : <Button type="button" variant="ghost" onClick={onClose} className="mt-2 min-h-12 text-muted-foreground">Manter sem limite</Button>}
    </div>
  );
}
