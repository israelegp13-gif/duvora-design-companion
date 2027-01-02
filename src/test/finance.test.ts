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

import { centsToPos, limitStatus, monthPace, posToCents, recentAverage, sliderScale, spentThisMonth, snapCents, tightness } from "@/lib/finance";

describe("limites por categoria", () => {
  const today = "2026-12-26";
  it("status: Dentro abaixo de 80%, Atenção de 80% a 100%, Acima após 100%", () => {
    expect(limitStatus(79000, 100000)).toBe("ok");
    expect(limitStatus(80000, 100000)).toBe("warn");
    expect(limitStatus(100000, 100000)).toBe("warn");
    expect(limitStatus(100001, 100000)).toBe("over");
    expect(limitStatus(5000, null)).toBe("none");
  });
  it("gasto do mês conta só despesas da categoria até hoje", () => {
    const txs = [tx({ category_id: "m", amount_cents: 1000, transaction_date: "2026-12-02" }), tx({ category_id: "m", amount_cents: 9000, transaction_date: "2026-12-28" }), tx({ category_id: "m", type: "income", amount_cents: 5000, transaction_date: "2026-12-03" }), tx({ category_id: "m", amount_cents: 7000, transaction_date: "2026-11-30" })];
    expect(spentThisMonth(txs, "m", today)).toBe(1000);
  });
  it("média recente ignora meses sem gasto", () => {
    const txs = [tx({ category_id: "m", amount_cents: 60000, transaction_date: "2026-11-10" }), tx({ category_id: "m", amount_cents: 40000, transaction_date: "2026-09-10" })];
    expect(recentAverage(txs, "m", today)).toBe(50000);
  });
  it("ritmo: projeta o fechamento e o que ainda cabe por dia", () => {
    const p = monthPace(52000, 60000, today); // dia 26 de 31
    expect(p.projected).toBe(62000);
    expect(p.overBy).toBe(2000);
    expect(p.perDay).toBe(1333); // (600-520)/6 dias
  });
  it("o meio do slider coincide com a média histórica e o fim com o dobro", () => {
    const s = sliderScale(85000, 30000);
    expect(s).toEqual({ mid: 85000, max: 170000 });
    expect(posToCents(0.5, s.max, s.mid)).toBe(85000);
    expect(centsToPos(85000, s.max, s.mid)).toBe(0.5);
    expect(posToCents(1, s.max, s.mid)).toBe(170000);
  });
  it("início do slider ajusta de R$ 10 em R$ 10", () => {
    expect(snapCents(12400)).toBe(12000);
    expect(snapCents(13600)).toBe(14000);
  });
});

describe("ajuste do teto", () => {
  it("fica mais apertado quando o teto diminui em relação ao histórico", () => {
    expect(tightness(85000, 170000)).toBe(0.5);
    expect(tightness(85000, 100000)).toBe(0.85);
    expect(tightness(85000, 80000)).toBe(1.0625);
  });
  it("sem histórico usa uma referência inicial de R$ 1.000", () => {
    expect(sliderScale(0, 0)).toEqual({ mid: 100000, max: 200000 });
  });
});

import { buildInstallments, installmentDates, maskMoney, splitCents } from "@/lib/finance";

describe("parcelamento", () => {
  it("distribui centavos sem perder nada", () => {
    const p = splitCents(10000, 3);
    expect(p).toEqual([3334, 3333, 3333]);
    expect(p.reduce((a, b) => a + b, 0)).toBe(10000);
    expect(splitCents(100001, 60).reduce((a, b) => a + b, 0)).toBe(100001);
  });
  it("datas mensais mantêm o dia e ajustam no fim do mês", () => {
    expect(installmentDates("2026-01-31", 4)).toEqual(["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"]);
    expect(installmentDates("2027-12-15", 2)).toEqual(["2027-12-15", "2028-01-15"]);
  });
  it("valor informado é o total; descrições numeradas", () => {
    const rows = buildInstallments(60000, 6, "2026-12-10", "Compra");
    expect(rows).toHaveLength(6);
    expect(rows.reduce((a, r) => a + r.amount_cents, 0)).toBe(60000);
    expect(rows[1]?.description).toBe("Compra (2/6)");
    expect(rows[5]?.installment_number).toBe(6);
  });
  it("parcelas futuras entram uma vez cada na previsão, sem repetir", () => {
    const today = "2026-12-05";
    const rows = buildInstallments(30000, 3, "2026-12-10", "TV").map((r, i) => tx({ ...r, id: String(i) }));
    const f = forecast(rows, today, 90);
    expect(f.futureExpense).toBe(30000);
    expect(f.items).toHaveLength(3);
  });
  it("máscara monetária pt-BR", () => {
    expect(maskMoney("123456")).toBe("1.234,56");
    expect(maskMoney("5")).toBe("0,05");
    expect(maskMoney("")).toBe("");
  });
});

import { contributionTotals, crossedMilestone, goalMilestones, goalPlan, monthsUntilDate } from "@/lib/finance";

describe("cofre do sonho", () => {
  it("meses até a data, no mínimo 1", () => {
    expect(monthsUntilDate("2027-12-01", "2027-01-01")).toBe(11);
    expect(monthsUntilDate("2027-01-20", "2027-01-01")).toBe(1);
    expect(monthsUntilDate("2027-02-01", "2027-01-01")).toBe(1);
  });
  it("quanto guardar por semana/mês, dividido pelo casal", () => {
    const plan = goalPlan(1200000, 480000, "2027-12-03", "2027-01-01", 2);
    expect(plan).not.toBeNull();
    expect(plan!.remaining).toBe(720000);
    expect(plan!.weeks).toBe(48);
    expect(plan!.perWeek).toBe(15000);
    expect(plan!.perWeekEach).toBe(7500);
    expect(plan!.perMonthEach * 2).toBeGreaterThanOrEqual(plan!.perMonth);
  });
  it("sem prazo, prazo passado ou meta completa não tem plano", () => {
    expect(goalPlan(100000, 0, null, "2027-01-01")).toBeNull();
    expect(goalPlan(100000, 0, "2026-12-31", "2027-01-01")).toBeNull();
    expect(goalPlan(100000, 100000, "2027-12-01", "2027-01-01")).toBeNull();
  });
  it("meta individual não divide", () => {
    const plan = goalPlan(100000, 0, "2027-02-01", "2027-01-01", 1);
    expect(plan!.perWeekEach).toBe(plan!.perWeek);
  });
  it("medalhas de marco", () => {
    expect(goalMilestones(0)).toEqual({ reached: [], next: 25 });
    expect(goalMilestones(40)).toEqual({ reached: [25], next: 50 });
    expect(goalMilestones(100)).toEqual({ reached: [25, 50, 75, 100], next: null });
    expect(crossedMilestone(20, 30)).toBe(25);
    expect(crossedMilestone(20, 80)).toBe(75);
    expect(crossedMilestone(30, 40)).toBeNull();
  });
  it("total de aportes por parceiro", () => {
    const rows = [
      { user_id: "lia", amount_cents: 260000 },
      { user_id: "dan", amount_cents: 220000 },
      { user_id: "lia", amount_cents: 10000 },
    ];
    expect(contributionTotals(rows, ["lia", "dan"])).toEqual([
      { userId: "lia", total: 270000, count: 2 },
      { userId: "dan", total: 220000, count: 1 },
    ]);
    expect(contributionTotals([], ["lia"])).toEqual([{ userId: "lia", total: 0, count: 0 }]);
  });
});
