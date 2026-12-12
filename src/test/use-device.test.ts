import { describe, expect, it } from "vitest";
import { classifyDevice } from "@/hooks/use-device";

describe("classifyDevice", () => {
  it("celular: tela estreita com toque", () => {
    expect(classifyDevice(false, false, true)).toBe("mobile|touch");
  });
  it("tablet: a partir de 768px", () => {
    expect(classifyDevice(true, false, true)).toBe("tablet|touch");
  });
  it("desktop: a partir de 1024px, com mouse", () => {
    expect(classifyDevice(true, true, false)).toBe("desktop|mouse");
  });
  it("janela estreita no computador continua com mouse", () => {
    expect(classifyDevice(false, false, false)).toBe("mobile|mouse");
  });
});
