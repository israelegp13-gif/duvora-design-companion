import { describe, expect, it } from "vitest";
import { forecast, parseMoney, periodRange, totals, type Tx } from "@/lib/finance";

const tx = (p: Partial<Tx>): Tx => ({ id: Math.random().toString(), type: "expense", amount_cents: 100, transaction_date: "2026-12-05", is_recurring: false, recurrence_type: null, category_id: "x", ...p });

describe("saldo", () => {
  it("SALDO = RECEITAS - DESPESAS", () => {
    expect(totals([tx({ type: "income", amount_cents: 500000 }), tx({ amount_cents: 12000 })]).balance).toBe(488000);
  });
  it("período do mês termina hoje (não inclui lançamentos futuros)", () => {
    expect(periodRange("m", "2026-12-05")).toEqual(["2026-12-01", "2026-12-05"]);
    expect(periodRange("w", "2026-12-05")).toEqual(["2026-11-30", "2026-12-05"]);
  });
});

describe("previsão", () => {
  const today = "2026-12-05";
  it("SALDO PROJETADO = ATUAL + RECEITAS FUTURAS - DESPESAS FUTURAS, sem contar duas vezes", () => {
    const r = forecast([
      tx({ type: "income", amount_cents: 100000, transaction_date: "2026-12-01" }),
      tx({ type: "income", amount_cents: 250000, transaction_date: "2026-12-10" }),
      tx({ amount_cents: 30000, transaction_date: "2026-12-20" }),
      tx({ amount_cents: 99999, transaction_date: "2027-02-01" }),
    ], today, 30);
    expect(r.current).toBe(100000);
    expect(r.futureIncome).toBe(250000);
    expect(r.futureExpense).toBe(30000);
    expect(r.projected).toBe(320000);
  });
  it("recorrente conta só as próximas ocorrências; histórico não gera previsão", () => {
    const r = forecast([
      tx({ amount_cents: 1000, transaction_date: "2026-11-08", is_recurring: true, recurrence_type: "weekly" }),
      tx({ type: "income", amount_cents: 5000, transaction_date: "2026-11-01" }),
    ], today, 15);
    // weekly from Nov 8: Dec 6, 13, 20 within (Dec 5, Dec 20]
    expect(r.futureExpense).toBe(3000);
    expect(r.futureIncome).toBe(0);
  });
});

describe("valores", () => {
  it("aceita formatos brasileiros e rejeita inválidos", () => {
    expect(parseMoney("1.234,56")).toBe(123456);
    expect(parseMoney("120")).toBe(12000);
    expect(parseMoney("0")).toBeNull();
    expect(parseMoney("-5")).toBeNull();
    expect(parseMoney("abc")).toBeNull();
  });
});
