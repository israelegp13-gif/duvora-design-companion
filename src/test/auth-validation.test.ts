import { describe, expect, it } from "vitest";
import {
  emailSchema,
  loginSchema,
  newPasswordSchema,
  signupSchema,
  authErrorMessage,
} from "@/lib/auth-validation";

describe("regras de acesso por e-mail", () => {
  const valid = {
    name: "Ana",
    email: "ana@example.com",
    password: "abcd1234",
    confirmation: "abcd1234",
    accepted: true,
  };
  it("exige nome no cadastro", () =>
    expect(signupSchema.safeParse({ ...valid, name: " " }).success).toBe(false));
  it("exige e-mail válido", () => expect(emailSchema.safeParse("ana").success).toBe(false));
  it("exige oito caracteres", () =>
    expect(
      signupSchema.safeParse({ ...valid, password: "abc1234", confirmation: "abc1234" }).success,
    ).toBe(false));
  it("exige uma letra", () =>
    expect(
      newPasswordSchema.safeParse({ password: "12345678", confirmation: "12345678" }).success,
    ).toBe(false));
  it("exige um número", () =>
    expect(
      newPasswordSchema.safeParse({ password: "abcdefgh", confirmation: "abcdefgh" }).success,
    ).toBe(false));
  it("exige confirmação igual", () =>
    expect(
      newPasswordSchema.safeParse({ password: valid.password, confirmation: "abcd1235" }).success,
    ).toBe(false));
  it("exige aceite explícito", () =>
    expect(signupSchema.safeParse({ ...valid, accepted: false }).success).toBe(false));
  it("aceita cadastro válido e normaliza nome e e-mail", () =>
    expect(signupSchema.parse({ ...valid, name: " Ana ", email: " ana@example.com " })).toEqual(
      valid,
    ));
  it("não impõe regras de cadastro a senhas de contas existentes", () =>
    expect(loginSchema.safeParse({ email: valid.email, password: "antiga" }).success).toBe(true));
  it("não revela detalhes de erros desconhecidos", () =>
    expect(authErrorMessage("private_internal_error")).not.toContain("private_internal_error"));
});
