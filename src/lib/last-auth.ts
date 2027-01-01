const KEY = "duvora:last-auth-method";

export type AuthMethod = "google" | "email";

/** Método usado no último acesso neste aparelho, para o selo "ÚLTIMO ACESSO". */
export function lastAuthMethod(): AuthMethod | null {
  try {
    const value = localStorage.getItem(KEY);
    return value === "google" || value === "email" ? value : null;
  } catch {
    return null;
  }
}

export function rememberAuthMethod(method: AuthMethod) {
  try {
    localStorage.setItem(KEY, method);
  } catch {
    /* armazenamento indisponível: o selo apenas não aparece */
  }
}
