// Pure money/date logic. Amounts are integer cents; dates are local "YYYY-MM-DD" strings.
export type TxType = "expense" | "income";
export type Recurrence = "weekly" | "monthly" | null;
export type Tx = {
  id: string;
  type: TxType;
  amount_cents: number;
  transaction_date: string;
  is_recurring: boolean;
  recurrence_type: Recurrence;
  category_id: string;
  recurrence_exceptions?: RecurrenceException[];
  recurrence_overrides?: RecurrenceOverride[];
};
export type RecurrenceException = { occurrence_date: string; action: "skip" | "move"; moved_to_date: string | null };
export type RecurrenceOverride = { occurrence_date: string; type: TxType; amount_cents: number; description: string; category_id: string; notes: string; account_id: string | null; paid: boolean };
export type Period = "d" | "w" | "m" | "a";

const pad = (n: number) => String(n).padStart(2, "0");
export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromISO = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y!, m! - 1, d!);
};
export const todayISO = () => toISO(new Date());

export function addDays(iso: string, n: number) {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

/** Adds months keeping the original day, clamped to the month's last day. */
export function addMonths(iso: string, n: number, day?: number) {
  const d = fromISO(iso);
  const want = day ?? d.getDate();
  const t = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
  t.setDate(Math.min(want, last));
  return toISO(t);
}

/** Realized range of a dashboard period, ending today so scheduled entries are never counted. */
export function periodRange(p: Period, today: string): [string, string] {
  const d = fromISO(today);
  if (p === "d") return [today, today];
  if (p === "w") {
    const dow = (d.getDay() + 6) % 7; // Monday = 0
    return [addDays(today, -dow), today];
  }
  if (p === "m") return [toISO(new Date(d.getFullYear(), d.getMonth(), 1)), today];
  return [`${d.getFullYear()}-01-01`, today];
}

export function inRange(txs: Tx[], from: string, to: string) {
  return txs.filter((t) => t.transaction_date >= from && t.transaction_date <= to);
}

export function totals(txs: Tx[]) {
  let income = 0;
  let expense = 0;
  for (const t of txs) {
    if (t.type === "income") income += t.amount_cents;
    else expense += t.amount_cents;
  }
  return { income, expense, balance: income - expense };
}

export function byCategory(txs: Tx[], type: TxType) {
  const m = new Map<string, number>();
  for (const t of txs) if (t.type === type) m.set(t.category_id, (m.get(t.category_id) ?? 0) + t.amount_cents);
  return [...m.entries()].map(([category_id, cents]) => ({ category_id, cents })).sort((a, b) => b.cents - a.cents);
}

/** Dates a transaction occurs strictly after `after` and up to `until`. */
export function occurrences(t: Tx, after: string, until: string): string[] {
  if (!t.is_recurring || !t.recurrence_type) {
    return t.transaction_date > after && t.transaction_date <= until ? [t.transaction_date] : [];
  }
  const exceptions = new Map((t.recurrence_exceptions ?? []).map((item) => [item.occurrence_date, item]));
  const out: string[] = [];
  const day = fromISO(t.transaction_date).getDate();
  let cur = t.transaction_date;
  for (let i = 0; cur <= until && i < 1000; i++) {
    if (cur > t.transaction_date) {
      const exception = exceptions.get(cur);
      if (!exception && cur > after) out.push(cur);
      if (exception?.action === "move" && exception.moved_to_date && exception.moved_to_date > after && exception.moved_to_date <= until) {
        out.push(exception.moved_to_date);
      }
    }
    cur = t.recurrence_type === "weekly" ? addDays(t.transaction_date, 7 * (i + 1)) : addMonths(t.transaction_date, i + 1, day);
  }
  // A moved occurrence may now sit before the requested range's original scheduled date.
  for (const exception of t.recurrence_exceptions ?? []) {
    if (exception.action === "move" && exception.moved_to_date && exception.moved_to_date > after && exception.moved_to_date <= until && !out.includes(exception.moved_to_date)) {
      out.push(exception.moved_to_date);
    }
  }
  return [...new Set(out)].sort();
}

/**
 * SALDO PROJETADO = SALDO ATUAL + RECEITAS FUTURAS - DESPESAS FUTURAS.
 * Current balance = every entry dated up to today. Future = entries dated after today
 * plus upcoming repeats of recurring entries; nothing is inferred from history.
 */
export function forecast(txs: Tx[], today: string, days: number) {
  const until = addDays(today, days);
  const realized = totals(txs.filter((t) => t.transaction_date <= today)).balance;
  const anticipatedToday = txs.reduce((sum, t) => {
    if (!t.is_recurring) return sum;
    return sum + (t.recurrence_exceptions ?? []).reduce((value, exception) => {
      if (exception.action !== "move" || !exception.moved_to_date || exception.moved_to_date > today || exception.occurrence_date <= t.transaction_date) return value;
      return value + (t.type === "income" ? t.amount_cents : -t.amount_cents);
    }, 0);
  }, 0);
  const current = realized + anticipatedToday;
  let futureIncome = 0;
  let futureExpense = 0;
  const items: { tx: Tx; date: string }[] = [];
  for (const t of txs) {
    for (const date of occurrences(t, today, until)) {
      items.push({ tx: t, date });
      if (t.type === "income") futureIncome += t.amount_cents;
      else futureExpense += t.amount_cents;
    }
  }
  items.sort((a, b) => a.date.localeCompare(b.date));
  return { current, futureIncome, futureExpense, projected: current + futureIncome - futureExpense, items, until };
}

export const brl = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Parses "1.234,56", "120,5" or "99.90" into cents; null when invalid or not positive. */
export function parseMoney(input: string): number | null {
  let s = input.trim().replace(/[R$\s]/g, "");
  if (!s || !/^[\d.,]+$/.test(s)) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if ((s.match(/\./g) ?? []).length > 1 || /\.\d{3}$/.test(s)) s = s.replace(/\./g, "");
  const v = Number(s);
  if (!Number.isFinite(v)) return null;
  const cents = Math.round(v * 100);
  return cents > 0 && cents <= 100000000000 ? cents : null;
}

// ---------- Limites por categoria ----------
export type LimitStatus = "none" | "ok" | "warn" | "over";

export function monthInfo(today: string) {
  const d = fromISO(today);
  const first = toISO(new Date(d.getFullYear(), d.getMonth(), 1));
  const daysInMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const day = d.getDate();
  return { first, daysInMonth, day, daysLeft: daysInMonth - day + 1, toMonthEnd: daysInMonth - day };
}

const expenseIn = (txs: Tx[], cat: string, from: string, to: string) =>
  txs.reduce((s, t) => (t.type === "expense" && t.category_id === cat && t.transaction_date >= from && t.transaction_date <= to ? s + t.amount_cents : s), 0);

/** Realized spending of a category in the current month, up to today. */
export function spentThisMonth(txs: Tx[], cat: string, today: string) {
  return expenseIn(txs, cat, monthInfo(today).first, today);
}

/** Spending of a category in a full past month (1 = last month). */
export function spentInPastMonth(txs: Tx[], cat: string, today: string, monthsAgo: number) {
  const d = fromISO(today);
  const from = toISO(new Date(d.getFullYear(), d.getMonth() - monthsAgo, 1));
  const to = toISO(new Date(d.getFullYear(), d.getMonth() - monthsAgo + 1, 0));
  return expenseIn(txs, cat, from, to);
}

/** Average of the last `months` full months that had spending; 0 without history. */
export function recentAverage(txs: Tx[], cat: string, today: string, months = 3) {
  const vals = Array.from({ length: months }, (_, i) => spentInPastMonth(txs, cat, today, i + 1)).filter((v) => v > 0);
  return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0;
}

/** Status of a month against its limit: Atenção from 80%, Acima past 100%. */
export function limitStatus(spent: number, limit: number | null | undefined): LimitStatus {
  if (!limit) return "none";
  const pct = spent / limit;
  if (pct > 1) return "over";
  if (pct >= 0.8) return "warn";
  return "ok";
}

/** Month pace: linear projection of realized spending and what still fits per remaining day (today included). */
export function monthPace(spent: number, limit: number, today: string) {
  const m = monthInfo(today);
  const projected = Math.round((spent / m.day) * m.daysInMonth);
  return { ...m, projected, overBy: Math.max(0, projected - limit), perDay: Math.max(0, Math.floor((limit - spent) / m.daysLeft)) };
}

const DEFAULT_REF = 100000; // R$ 1.000 for categories without history

/**
 * Slider scale adapted to history: the middle of the track is the reference
 * (max of recent average and this month's spending), the end is 2x the reference,
 * widened when the current limit is beyond it.
 */
export function sliderScale(avg: number, spent: number, limit?: number | null) {
  const mid = Math.max(avg, spent) || DEFAULT_REF;
  const raw = Math.max(mid * 2, (limit ?? 0) * 1.25, 20000);
  const step = raw <= 100000 ? 5000 : raw <= 500000 ? 10000 : 50000;
  const max = Math.ceil(raw / step) * step;
  return { mid: Math.min(mid, max / 2), max };
}

/** Finer steps at low values: R$10 up to R$500, R$50 up to R$2.000, then R$100. */
export function snapCents(v: number) {
  const step = v < 50000 ? 1000 : v < 200000 ? 5000 : 10000;
  return Math.max(1000, Math.round(v / step) * step);
}

const CURVE = 1.5;
/** Track position (0..1) to cents. Non-linear first half up to `mid`, linear to `max`. */
export function posToCents(p: number, max: number, mid: number) {
  const q = Math.min(1, Math.max(0, p));
  const v = q <= 0.5 ? mid * Math.pow(q / 0.5, CURVE) : mid + (max - mid) * ((q - 0.5) / 0.5);
  return snapCents(v);
}
export function centsToPos(v: number, max: number, mid: number) {
  if (v <= 0) return 0;
  if (v <= mid) return 0.5 * Math.pow(v / mid, 1 / CURVE);
  return Math.min(1, 0.5 + 0.5 * ((v - mid) / (max - mid)));
}

/** How tight a limit is versus what the couple usually spends (>1 = below habit). */
export function tightness(reference: number, limit: number) {
  return limit > 0 ? reference / limit : 0;
}

// ---------- Parcelamento ----------
/** Splits a total into `n` integer-cent parts that sum exactly to the total; leftover cents go to the first parts. */
export function splitCents(total: number, n: number): number[] {
  const base = Math.floor(total / n);
  const rest = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < rest ? 1 : 0));
}

/** Monthly dates from the first installment, keeping its day and clamping to the month's last day. */
export function installmentDates(first: string, n: number): string[] {
  const day = fromISO(first).getDate();
  return Array.from({ length: n }, (_, i) => (i === 0 ? first : addMonths(first, i, day)));
}

export type InstallmentRow = { amount_cents: number; transaction_date: string; description: string; installment_number: number; installment_total: number };

/** Builds the real rows of an installment purchase from its TOTAL amount. */
export function buildInstallments(total: number, n: number, first: string, description: string): InstallmentRow[] {
  const parts = splitCents(total, n);
  const dates = installmentDates(first, n);
  const base = description.trim().slice(0, 110);
  return parts.map((amount_cents, i) => ({
    amount_cents,
    transaction_date: dates[i] ?? first,
    description: `${base || "Parcela"} (${i + 1}/${n})`,
    installment_number: i + 1,
    installment_total: n,
  }));
}

/** Live currency mask: keeps digits only and reads them as cents ("123456" -> 1234,56). */
export function maskMoney(input: string): string {
  const digits = input.replace(/\D/g, "").replace(/^0+/, "").slice(0, 13);
  if (!digits) return "";
  return (Number(digits) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export const statusLabel = (type: TxType, paid: boolean) => (type === "expense" ? (paid ? "Pago" : "Pendente") : paid ? "Recebido" : "A receber");

/** Bank account balance: initial + audited adjustments + realized (paid and dated up to today) entries + realized transfers. */
export type AccountTx = { account_id: string | null; type: TxType; amount_cents: number; transaction_date: string; paid: boolean };
export type AccountTransfer = { from_account_id: string; to_account_id: string; amount_cents: number; transfer_date: string };
export type AccountBalanceSnapshot = { account_id: string; period_end: string; closing_balance_cents: number; created_at: string };
export type GoalAccountContribution = { account_id: string | null; amount_cents: number; contribution_date: string; created_at: string };
export function accountBalance(
  account: { id: string; initial_cents: number },
  txs: AccountTx[],
  adjustments: { account_id: string; delta_cents: number; created_at?: string }[],
  transfers: AccountTransfer[],
  today: string,
  snapshots: AccountBalanceSnapshot[] = [],
  contributions: GoalAccountContribution[] = [],
) {
  const snapshot = snapshots
    .filter((item) => item.account_id === account.id && item.period_end <= today)
    .sort((a, b) => b.period_end.localeCompare(a.period_end) || b.created_at.localeCompare(a.created_at))[0];
  let b = snapshot?.closing_balance_cents ?? account.initial_cents;
  for (const a of adjustments) {
    if (a.account_id === account.id && (!snapshot || !a.created_at || a.created_at > snapshot.created_at)) b += a.delta_cents;
  }
  for (const t of txs) {
    if (t.account_id !== account.id || !t.paid || t.transaction_date > today || (snapshot && t.transaction_date <= snapshot.period_end)) continue;
    b += t.type === "income" ? t.amount_cents : -t.amount_cents;
  }
  for (const t of transfers) {
    if (t.transfer_date > today || (snapshot && t.transfer_date <= snapshot.period_end)) continue;
    if (t.from_account_id === account.id) b -= t.amount_cents;
    if (t.to_account_id === account.id) b += t.amount_cents;
  }
  for (const contribution of contributions) {
    if (contribution.account_id === account.id && contribution.contribution_date <= today && (!snapshot || contribution.created_at > snapshot.created_at)) {
      b -= contribution.amount_cents;
    }
  }
  return b;
}

// ---------- Cofre do Sonho (metas) ----------
export type GoalPlan = { remaining: number; months: number; weeks: number; perMonth: number; perWeek: number; perMonthEach: number; perWeekEach: number };

/** Whole calendar months from today until target (at least 1), matching the goal form. */
export function monthsUntilDate(target: string, today: string) {
  const now = fromISO(today);
  const due = fromISO(target);
  const months = (due.getFullYear() - now.getFullYear()) * 12 + due.getMonth() - now.getMonth();
  return Math.max(1, months + (due.getDate() > now.getDate() ? 1 : 0));
}

/**
 * How much to save per week/month to reach a goal by its date, split evenly
 * between partners. Null without a future date or when already complete.
 * Per-partner values round up so following the plan always reaches the goal.
 */
export function goalPlan(target: number, current: number, targetDate: string | null, today: string, partners = 2): GoalPlan | null {
  const remaining = Math.max(0, target - current);
  if (!targetDate || remaining === 0 || targetDate <= today) return null;
  const days = Math.round((fromISO(targetDate).getTime() - fromISO(today).getTime()) / 86_400_000);
  const weeks = Math.max(1, Math.ceil(days / 7));
  const months = monthsUntilDate(targetDate, today);
  const perMonth = Math.ceil(remaining / months);
  const perWeek = Math.ceil(remaining / weeks);
  const people = Math.max(1, partners);
  return { remaining, months, weeks, perMonth, perWeek, perMonthEach: Math.ceil(perMonth / people), perWeekEach: Math.ceil(perWeek / people) };
}

export const GOAL_MILESTONES = [25, 50, 75, 100] as const;

/** Milestones reached at a progress percent, plus the next one to chase. */
export function goalMilestones(percent: number) {
  const reached = GOAL_MILESTONES.filter((m) => percent >= m);
  const next = GOAL_MILESTONES.find((m) => percent < m) ?? null;
  return { reached: [...reached], next };
}

/** Highest milestone crossed going from before% to after%, or null. */
export function crossedMilestone(beforePercent: number, afterPercent: number): number | null {
  const crossed = GOAL_MILESTONES.filter((m) => beforePercent < m && afterPercent >= m);
  return crossed.length ? crossed[crossed.length - 1]! : null;
}

export type GoalContributionLike = { user_id: string; amount_cents: number };

/** Total saved per partner, in the order of `userIds` (missing partners get 0). */
export function contributionTotals(contributions: GoalContributionLike[], userIds: string[]) {
  return userIds.map((userId) => ({
    userId,
    total: contributions.reduce((sum, c) => (c.user_id === userId ? sum + c.amount_cents : sum), 0),
    count: contributions.filter((c) => c.user_id === userId).length,
  }));
}
