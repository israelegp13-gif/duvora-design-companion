import { describe, expect, it } from "vitest";
import { canContinue, parseAlignmentAnswers, questionnaireProgress, questionnaireSteps } from "./alignment";

describe("financial alignment questionnaire", () => {
  it("uses the five essential themes in the approved order", () => {
    expect(questionnaireSteps({})).toEqual(["accounts", "autonomy", "contribution", "unexpected", "home"]);
  });

  it("requires one answer per essential step", () => {
    expect(canContinue("accounts", {})).toBe(false);
    expect(canContinue("accounts", { accounts: "proportional" })).toBe(true);
    expect(canContinue("autonomy", { autonomy: "medium" })).toBe(true);
    expect(canContinue("contribution", { contribution: ["tempo"] })).toBe(true);
    expect(canContinue("unexpected", { unexpected: "recalculate" })).toBe(true);
    expect(canContinue("home", { home: "valuable" })).toBe(true);
  });

  it("calculates progress across five steps", () => {
    expect(questionnaireProgress({}, "contribution")).toEqual({ current: 3, total: 5, percent: 60 });
  });

  it("continues to parse existing answers without exposing private financial fields in comparison logic", () => {
    const legacy = parseAlignmentAnswers({ name: "Ana", dates: "split", income_cents: 250000, accounts: "half" });
    expect(legacy.name).toBe("Ana");
    expect(legacy.dates).toBe("split");
    expect(legacy.income_cents).toBe(250000);
    expect(legacy.accounts).toBe("half");
  });
});
