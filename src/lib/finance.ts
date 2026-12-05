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
};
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
  const out: string[] = [];
  if (!t.is_recurring || !t.recurrence_type) {
    if (t.transaction_date > after && t.transaction_date <= until) out.push(t.transaction_date);
    return out;
  }
  const day = fromISO(t.transaction_date).getDate();
  let cur = t.transaction_date;
  for (let i = 0; cur <= until && i < 1000; i++) {
    if (cur > after) out.push(cur);
    cur = t.recurrence_type === "weekly" ? addDays(t.transaction_date, 7 * (i + 1)) : addMonths(t.transaction_date, i + 1, day);
  }
  return out;
}

/**
 * SALDO PROJETADO = SALDO ATUAL + RECEITAS FUTURAS - DESPESAS FUTURAS.
 * Current balance = every entry dated up to today. Future = entries dated after today
 * plus upcoming repeats of recurring entries; nothing is inferred from history.
 */
export function forecast(txs: Tx[], today: string, days: number) {
  const until = addDays(today, days);
  const current = totals(txs.filter((t) => t.transaction_date <= today)).balance;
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
