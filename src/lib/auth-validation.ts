import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .email("Informe um e-mail válido.")
  .max(254, "E-mail muito longo.");
export const passwordSchema = z
  .string()
  .min(8, "A senha deve ter pelo menos 8 caracteres.")
  .max(128, "Use até 128 caracteres na senha.")
  .regex(/[\p{L}]/u, "Inclua pelo menos uma letra na senha.")
  .regex(/[0-9]/, "Inclua pelo menos um número na senha.");
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Informe sua senha.").max(128),
});
export const newPasswordSchema = z
  .object({ password: passwordSchema, confirmation: z.string() })
  .refine((v) => v.password === v.confirmation, {
    message: "As senhas não coincidem.",
    path: ["confirmation"],
  });
export const signupSchema = z
  .object({
    name: z.string().trim().min(1, "Informe seu nome.").max(80, "Use até 80 caracteres no nome."),
    email: emailSchema,
    password: passwordSchema,
    confirmation: z.string(),
    accepted: z.literal(true, {
      errorMap: () => ({ message: "Você precisa aceitar os termos para criar sua conta." }),
    }),
  })
  .refine((v) => v.password === v.confirmation, {
    message: "As senhas não coincidem.",
    path: ["confirmation"],
  });

export function authErrorMessage(code?: string) {
  if (code === "invalid_credentials")
    return "E-mail ou senha incorretos. Confira seus dados e tente novamente.";
  if (code === "email_not_confirmed")
    return "Este acesso ainda exige confirmação de e-mail. Desative essa exigência nas configurações do Supabase para liberar o login imediato.";
  if (code === "user_already_exists" || code === "email_exists")
    return "Este e-mail já está cadastrado. Entre com sua senha ou use “Esqueceu sua senha?” para recuperar o acesso.";
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit")
    return "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.";
  if (code === "same_password") return "Escolha uma senha diferente da anterior.";
  if (code === "weak_password")
    return "Escolha uma senha mais forte, com pelo menos 8 caracteres, uma letra e um número.";
  return "Não foi possível concluir. Confira sua conexão e tente novamente.";
}
