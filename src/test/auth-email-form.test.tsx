import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthEmailForm } from "@/components/app/AuthEmailForm";

const auth = vi.hoisted(() => ({
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
  resend: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));
beforeEach(() => {
  vi.resetAllMocks();
});
afterEach(cleanup);

describe("formulário compartilhado de acesso", () => {
  it("começa recolhido: e-mail é botão e o selo marca o último acesso", () => {
    localStorage.setItem("duvora:last-auth-method", "email");
    render(<AuthEmailForm />);
    expect(screen.queryByLabelText("E-mail")).not.toBeInTheDocument();
    expect(screen.getByText("ÚLTIMO ACESSO")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Continuar com e-mail/ }));
    expect(screen.getByLabelText("E-mail")).toBeInTheDocument();
    localStorage.removeItem("duvora:last-auth-method");
  });
  it("entra sem navegar em paralelo ao fluxo da rota", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: null });
    render(<AuthEmailForm />);
    fireEvent.click(screen.getByRole("button", { name: "Continuar com e-mail" }));
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "ana@example.com" } });
    fireEvent.change(screen.getByLabelText("Senha"), { target: { value: "abcd1234" } });
    fireEvent.click(screen.getByRole("button", { name: /^Entrar$/ }));
    await waitFor(() =>
      expect(auth.signInWithPassword).toHaveBeenCalledWith({
        email: "ana@example.com",
        password: "abcd1234",
      }),
    );
  });
  it("mantém o cadastro sem sessão na confirmação e bloqueia reenvio imediato", async () => {
    auth.signUp.mockResolvedValue({ data: { session: null }, error: null });
    render(<AuthEmailForm />);
    fireEvent.click(screen.getByRole("button", { name: /^Criar conta$/ }));
    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Ana" } });
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "ana@example.com" } });
    fireEvent.change(screen.getByLabelText("Senha", { exact: true }), {
      target: { value: "abcd1234" },
    });
    fireEvent.change(screen.getByLabelText("Confirmar senha"), { target: { value: "abcd1234" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /^Criar conta$/ }));
    await screen.findByText(
      "O cadastro foi recebido, mas o acesso imediato ainda depende de desativar a confirmação de e-mail nas configurações do Supabase.",
    );
    expect(auth.signUp).toHaveBeenCalledWith({
      email: "ana@example.com",
      password: "abcd1234",
      options: { data: { full_name: "Ana" }, emailRedirectTo: window.location.origin + "/auth" },
    });
  });
  it("recuperação pede link com retorno público e mensagem neutra", async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ error: null });
    render(<AuthEmailForm />);
    fireEvent.click(screen.getByRole("button", { name: "Esqueceu sua senha?" }));
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "ana@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar link de recuperação" }));
    await screen.findByText(/Se este e-mail estiver cadastrado/);
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith("ana@example.com", {
      redirectTo: window.location.origin + "/reset-password",
    });
  });
  it("não permite salvar senha sem sessão de recuperação", () => {
    render(<AuthEmailForm recovery />);
    expect(screen.getByRole("button", { name: "Salvar nova senha" })).toBeDisabled();
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
  it("recuperação atualiza só password e encerra sessão antes de voltar", async () => {
    auth.updateUser.mockResolvedValue({ error: null });
    auth.signOut.mockResolvedValue({ error: null });
    const done = vi.fn();
    render(<AuthEmailForm recovery recoverySession onRecoveryDone={done} />);
    fireEvent.change(screen.getByLabelText("Nova senha"), { target: { value: "nova1234" } });
    fireEvent.change(screen.getByLabelText("Confirmar senha"), { target: { value: "nova1234" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar nova senha" }));
    await waitFor(() => expect(done).toHaveBeenCalledOnce());
    expect(auth.updateUser).toHaveBeenCalledWith({ password: "nova1234" });
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  });
});
