import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  authErrorMessage,
  emailSchema,
  loginSchema,
  newPasswordSchema,
  signupSchema,
} from "@/lib/auth-validation";

type Mode = "login" | "signup" | "forgot" | "confirmation";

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
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus();
  }, [mode, recovery]);
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((v) => Math.max(0, v - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);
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
  const resend = () =>
    run(async () => {
      if (cooldown > 0) return;
      setCooldown(60);
      const result = await supabase.auth.resend({
        type: "signup",
        email,
        options: { emailRedirectTo: window.location.origin + "/auth" },
      });
      if (result.error) {
        setError(authErrorMessage(result.error.code));
        return;
      }
      setMessage(
        "Se houver uma confirmação pendente, enviamos um novo link. Confira também a pasta de spam.",
      );
    });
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
          redirectTo: window.location.origin + "/auth?mode=recovery",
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
          setError(authErrorMessage(result.error.code));
          return;
        }
        // Auth may deliberately hide existing accounts. Never infer existence from identities.
        setEmail(parsed.data.email);
        setPassword("");
        setConfirmation("");
        if (!result.data.session) {
          setMode("confirmation");
          setCooldown(60);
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
    });
  };
  const signup = !recovery && mode === "signup";
  const login = !recovery && mode === "login";
  return (
    <div className="flex flex-col gap-4 text-foreground">
      {login && (
        <>
          {google}
          <div className="flex items-center gap-3 text-[10px] font-semibold tracking-wide text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            OU ENTRE COM SEU E-MAIL
            <span className="h-px flex-1 bg-border" />
          </div>
        </>
      )}
      {!login && (
        <h3 ref={title} tabIndex={-1} className="text-xl font-medium outline-hidden">
          {recovery
            ? "Crie uma nova senha"
            : mode === "signup"
              ? "Criar conta"
              : mode === "forgot"
                ? "Recuperar senha"
                : "Confirme seu e-mail"}
        </h3>
      )}
      {!recovery && mode === "confirmation" ? (
        <>
          <p role="status" className="text-sm leading-relaxed">
            Enviamos um link para seu e-mail. Confirme seu endereço para acessar o DUVORA.
          </p>
          <p className="text-xs text-muted-foreground">
            Se você já tem uma conta, entre ou recupere sua senha. Confira também a pasta de spam.
          </p>
          <Button
            type="button"
            onClick={() => void resend()}
            disabled={busy || cooldown > 0}
            className="min-h-12 rounded-xl"
          >
            {cooldown > 0 ? `Reenviar em ${cooldown}s` : "Reenviar confirmação"}
          </Button>
        </>
      ) : (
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
          {signup && (
            <>
              <label className="flex items-start gap-3 text-sm leading-relaxed">
                <input
                  type="checkbox"
                  checked={accepted}
                  onChange={(e) => setAccepted(e.target.checked)}
                  disabled={busy}
                  required
                  className="mt-1 size-5 shrink-0 accent-brand"
                />
                Aceito os Termos de Uso e a Política de Privacidade.
              </label>
              {/* TODO: Add links to approved legal pages before launch. No legal documents currently exist. */}
              <p className="text-xs text-muted-foreground">
                Os documentos completos serão disponibilizados antes do lançamento do cadastro por
                e-mail.
              </p>
            </>
          )}
          {recovery && !recoverySession && (
            <p role="alert" className="text-sm text-expense-fg">
              Abra um link de recuperação válido enviado ao seu e-mail. Se ele expirou, solicite
              outro.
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
            onClick={() => changeMode("signup")}
            className="min-h-12 px-0"
          >
            Criar conta
          </Button>
          <Button
            variant="link"
            type="button"
            disabled={busy}
            onClick={() => changeMode("forgot")}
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
