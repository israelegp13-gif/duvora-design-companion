import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { lastAuthMethod, rememberAuthMethod } from "@/lib/last-auth";
import { Input } from "@/components/ui/input";
import {
  authErrorMessage,
  emailSchema,
  loginSchema,
  newPasswordSchema,
  signupSchema,
} from "@/lib/auth-validation";

type Mode = "login" | "signup" | "forgot";

function PasswordField({
  id,
  label,
  value,
  onChange,
  disabled,
  fresh,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  fresh: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          autoComplete={fresh ? "new-password" : "current-password"}
          maxLength={128}
          required
          className="h-12 rounded-xl pr-12"
        />
        <button
          type="button"
          aria-label={`${visible ? "Ocultar" : "Mostrar"} ${label.toLowerCase()}`}
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
          disabled={disabled}
          className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-xl focus-visible:ring-2 focus-visible:ring-brand"
        >
          {visible ? (
            <EyeOff aria-hidden="true" className="size-5" />
          ) : (
            <Eye aria-hidden="true" className="size-5" />
          )}
        </button>
      </div>
    </div>
  );
}

export function AuthEmailForm({
  recovery = false,
  recoverySession = false,
  onRecoveryDone,
  google,
}: {
  recovery?: boolean;
  recoverySession?: boolean;
  onRecoveryDone?: () => void;
  google?: React.ReactNode;
}) {
  const [mode, setMode] = useState<Mode>("login");
  // E-mail começa como botão; o formulário só aparece depois do clique.
  const [emailOpen, setEmailOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus();
  }, [mode, recovery]);
  const changeMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setMessage(null);
    setPassword("");
    setConfirmation("");
  };
  const run = async (action: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await action();
    } catch {
      setError(authErrorMessage());
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    void run(async () => {
      if (recovery) {
        const parsed = newPasswordSchema.safeParse({ password, confirmation });
        if (!parsed.success) {
          setError(parsed.error.issues[0]?.message ?? "Confira sua senha.");
          return;
        }
        if (!recoverySession) {
          setError("Abra o link enviado ao seu e-mail para definir uma nova senha.");
          return;
        }
        const result = await supabase.auth.updateUser({ password: parsed.data.password });
        if (result.error) {
          setError(authErrorMessage(result.error.code));
          return;
        }
        const signedOut = await supabase.auth.signOut({ scope: "local" });
        if (signedOut.error) {
          setError(
            "Senha alterada. Não foi possível encerrar esta sessão. Recarregue para continuar.",
          );
          return;
        }
        setPassword("");
        setConfirmation("");
        setMode("login");
        setMessage("Sua senha foi alterada. Entre com a nova senha.");
        onRecoveryDone?.();
        return;
      }
      if (mode === "forgot") {
        const parsed = emailSchema.safeParse(email);
        if (!parsed.success) {
          setError(parsed.error.issues[0]?.message ?? "Confira seu e-mail.");
          return;
        }
        const result = await supabase.auth.resetPasswordForEmail(parsed.data, {
          redirectTo: window.location.origin + "/reset-password",
        });
        if (result.error) {
          setError(authErrorMessage(result.error.code));
          return;
        }
        setMessage(
          "Se este e-mail estiver cadastrado, você receberá um link para redefinir sua senha. Confira também o spam.",
        );
        return;
      }
      if (mode === "signup") {
        const parsed = signupSchema.safeParse({ name, email, password, confirmation, accepted });
        if (!parsed.success) {
          setError(parsed.error.issues[0]?.message ?? "Confira os campos.");
          return;
        }
        const result = await supabase.auth.signUp({
          email: parsed.data.email,
          password: parsed.data.password,
          options: {
            data: { full_name: parsed.data.name },
            emailRedirectTo: window.location.origin + "/auth",
          },
        });
        if (result.error) {
          const duplicateEmail =
            result.error.code === "user_already_exists" ||
            result.error.code === "email_exists" ||
            /already registered|user exists|email.*already/i.test(result.error.message ?? "");
          setError(
            duplicateEmail
              ? "Este e-mail já está cadastrado. Entre com sua senha ou use “Esqueceu sua senha?” para recuperar o acesso."
              : authErrorMessage(result.error.code),
          );
          return;
        }
        rememberAuthMethod("email");
        setEmail(parsed.data.email);
        setPassword("");
        setConfirmation("");
        if (!result.data.session) {
          setMessage("O cadastro foi recebido, mas o acesso imediato ainda depende de desativar a confirmação de e-mail nas configurações do Supabase.");
        }
        return;
      }
      const parsed = loginSchema.safeParse({ email, password });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? "Confira os campos.");
        return;
      }
      const result = await supabase.auth.signInWithPassword(parsed.data);
      if (result.error) setError(authErrorMessage(result.error.code));
      else rememberAuthMethod("email");
    });
  };
  const signup = !recovery && mode === "signup";
  const login = !recovery && mode === "login";
  const collapsed = login && !emailOpen;
  return (
    <div className="flex flex-col gap-4 text-foreground">
      {login && (
        <>
          {google}
          {collapsed && (
            <button
              type="button"
              onClick={() => setEmailOpen(true)}
              disabled={busy}
              className="relative flex min-h-12 items-center justify-center rounded-full border border-border bg-card px-3 text-[14px] font-medium text-foreground transition-[background-color,transform] duration-200 hover:bg-muted active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:opacity-60"
            >
              Continuar com e-mail
              {lastAuthMethod() === "email" && (
                <span className="absolute -top-2 right-4 rounded-full bg-brand px-2 py-0.5 text-[9px] font-bold tracking-[0.08em] text-cream">
                  ÚLTIMO ACESSO
                </span>
              )}
            </button>
          )}
        </>
      )}
      {!login && (
        <h3 ref={title} tabIndex={-1} className="text-xl font-medium outline-hidden">
          {recovery
            ? "Crie uma nova senha"
            : mode === "signup"
              ? "Criar conta"
              : "Recuperar senha"}
        </h3>
      )}
      {!collapsed && (
      <form onSubmit={submit} noValidate className="flex flex-col gap-4" aria-busy={busy}>
          {signup && (
            <div className="space-y-2">
              <label htmlFor="auth-name" className="text-sm font-medium">
                Nome
              </label>
              <Input
                id="auth-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                maxLength={80}
                required
                disabled={busy}
                className="h-12 rounded-xl"
              />
            </div>
          )}
          {!recovery && (
            <div className="space-y-2">
              <label htmlFor="auth-email" className="text-sm font-medium">
                E-mail
              </label>
              <Input
                id="auth-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                inputMode="email"
                maxLength={254}
                required
                disabled={busy}
                className="h-12 rounded-xl"
              />
            </div>
          )}
          {(login || signup || recovery) && (
            <PasswordField
              id="auth-password"
              label={recovery ? "Nova senha" : "Senha"}
              value={password}
              onChange={setPassword}
              disabled={busy}
              fresh={!login}
            />
          )}
          {signup && (
            <label className="flex items-start gap-3 text-sm leading-relaxed text-muted-foreground">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(event) => setAccepted(event.target.checked)}
                disabled={busy}
                required
                className="mt-1 size-4 shrink-0 accent-brand"
              />
              <span>Li e aceito os Termos de Uso e a Política de Privacidade do DUVORA.</span>
            </label>
          )}
          {(signup || recovery) && (
            <>
              <p className="text-xs text-muted-foreground">
                Use pelo menos 8 caracteres, uma letra e um número.
              </p>
              <PasswordField
                id="auth-confirmation"
                label="Confirmar senha"
                value={confirmation}
                onChange={setConfirmation}
                disabled={busy}
                fresh
              />
            </>
          )}
          {recovery && !recoverySession && (
            <p role="alert" className="text-sm text-expense-fg">
              Este link de recuperação é inválido, expirou ou já foi utilizado. Volte ao login e solicite um novo link para cadastrar sua senha.
            </p>
          )}
          <Button
            type="submit"
            disabled={busy || (recovery && !recoverySession)}
            className="min-h-12 rounded-xl"
          >
            {busy
              ? "Aguarde..."
              : recovery
                ? "Salvar nova senha"
                : signup
                  ? "Criar conta"
                  : mode === "forgot"
                    ? "Enviar link de recuperação"
                    : "Entrar"}
          </Button>
        </form>
      )}
      {error && (
        <p role="alert" className="text-sm font-medium text-expense-fg">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-sm leading-relaxed text-brand">
          {message}
        </p>
      )}
      {login ? (
        <div className="flex flex-wrap justify-between gap-2">
          <Button
            variant="link"
            type="button"
            disabled={busy}
            onClick={() => { setEmailOpen(true); changeMode("signup"); }}
            className="min-h-12 px-0"
          >
            Criar conta
          </Button>
          <Button
            variant="link"
            type="button"
            disabled={busy}
            onClick={() => { setEmailOpen(true); changeMode("forgot"); }}
            className="min-h-12 px-0"
          >
            Esqueceu sua senha?
          </Button>
        </div>
      ) : (
        <Button
          variant="link"
          type="button"
          disabled={busy}
          className="min-h-12"
          onClick={async () => {
            if (recovery) {
              const result = await supabase.auth.signOut({ scope: "local" });
              if (result.error) {
                setError(authErrorMessage(result.error.code));
                return;
              }
              onRecoveryDone?.();
            }
            changeMode("login");
          }}
        >
          Voltar ao login
        </Button>
      )}
    </div>
  );
}
