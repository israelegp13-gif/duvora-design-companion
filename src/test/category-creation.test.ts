import { describe, expect, it } from "vitest";
import { categoryColors, categoryIcons, categoryCreationSchema } from "@/lib/category-creation";

const valid = { name: "Pets", type: "expense", color: categoryColors[0].value, icon: categoryIcons[0].path, limitCents: 25000 };
describe("couple category validation", () => {
  it("requires a trimmed name of at most 60 characters", () => {
    expect(categoryCreationSchema.safeParse({ ...valid, name: " " }).success).toBe(false);
    expect(categoryCreationSchema.safeParse({ ...valid, name: "a".repeat(61) }).success).toBe(false);
    expect(categoryCreationSchema.parse({ ...valid, name: " Pets " }).name).toBe("Pets");
  });
  it("accepts zero as no limit and rejects negative or fractional cents", () => {
    expect(categoryCreationSchema.parse({ ...valid, limitCents: 0 }).limitCents).toBe(0);
    expect(categoryCreationSchema.safeParse({ ...valid, limitCents: -1 }).success).toBe(false);
    expect(categoryCreationSchema.safeParse({ ...valid, limitCents: 1.5 }).success).toBe(false);
  });
  it("allows income only without a monthly limit", () => {
    expect(categoryCreationSchema.safeParse({ ...valid, type: "income" }).success).toBe(false);
    expect(categoryCreationSchema.safeParse({ ...valid, type: "income", limitCents: 0 }).success).toBe(true);
  });
  it("restricts icon and color to the supported palette", () => {
    expect(categoryCreationSchema.safeParse({ ...valid, color: "url(evil)" }).success).toBe(false);
    expect(categoryCreationSchema.safeParse({ ...valid, icon: "<script>" }).success).toBe(false);
  });
});