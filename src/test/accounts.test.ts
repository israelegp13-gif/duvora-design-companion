import { describe, expect, it } from "vitest";
import { accountBalance, type AccountTx } from "@/lib/finance";

const acc = { id: "a", initial_cents: 10000 };
const t = (p: Partial<AccountTx>): AccountTx => ({ account_id: "a", type: "expense", amount_cents: 1000, transaction_date: "2026-12-01", paid: true, ...p });

describe("accountBalance", () => {
  it("starts at the initial balance", () => expect(accountBalance(acc, [], [], [], "2026-12-10")).toBe(10000));
  it("counts only paid entries dated up to today", () => {
    const txs = [t({}), t({ type: "income", amount_cents: 500 }), t({ paid: false }), t({ transaction_date: "2026-12-20" }), t({ account_id: null }), t({ account_id: "b" })];
    expect(accountBalance(acc, txs, [], [], "2026-12-10")).toBe(9500);
  });
  it("applies adjustments and realized transfers in both directions", () => {
    const tr = [
      { from_account_id: "a", to_account_id: "b", amount_cents: 2000, transfer_date: "2026-12-05" },
      { from_account_id: "b", to_account_id: "a", amount_cents: 300, transfer_date: "2026-12-06" },
      { from_account_id: "a", to_account_id: "b", amount_cents: 9999, transfer_date: "2026-12-30" },
    ];
    expect(accountBalance(acc, [], [{ account_id: "a", delta_cents: -100 }], tr, "2026-12-10")).toBe(8200);
    expect(accountBalance({ id: "b", initial_cents: 0 }, [], [], tr, "2026-12-10")).toBe(1700);
  });
});
