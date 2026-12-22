import { describe, expect, it } from "vitest";
import { accountBalance, totals } from "@/lib/finance";

describe("aportes em objetivos", () => {
  const account = { id: "account-1", initial_cents: 100000 };

  it("desconta o aporte do saldo da conta sem registrar despesa", () => {
    const balance = accountBalance(account, [], [], [], "2026-12-21", [], [
      { account_id: "account-1", amount_cents: 25000, contribution_date: "2026-12-21", created_at: "2026-12-21T12:00:00Z" },
    ]);

    expect(balance).toBe(75000);
    expect(totals([])).toEqual({ income: 0, expense: 0, balance: 0 });
  });

  it("desconta aportes registrados após o extrato, mesmo com data de aporte anterior", () => {
    const balance = accountBalance(account, [], [], [], "2026-12-21", [
      { account_id: "account-1", period_end: "2026-12-20", closing_balance_cents: 90000, created_at: "2026-12-20T15:00:00Z" },
    ], [
      { account_id: "account-1", amount_cents: 15000, contribution_date: "2026-12-18", created_at: "2026-12-21T12:00:00Z" },
    ]);

    expect(balance).toBe(75000);
  });
});
