import { useEffect, useState } from "react";

const STORAGE_KEY = "duvora:balances-hidden";

/** Mantém a preferência de ocultação entre telas, recargas e novas sessões no mesmo navegador. */
export function useBalanceVisibility() {
  const [hidden, setHidden] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem(STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(hidden));
    } catch {
      // A preferência continua válida durante a sessão mesmo se o armazenamento estiver indisponível.
    }
  }, [hidden]);

  useEffect(() => {
    const syncPreference = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return;
      setHidden(event.newValue === "true");
    };
    window.addEventListener("storage", syncPreference);
    return () => window.removeEventListener("storage", syncPreference);
  }, []);

  return [hidden, setHidden] as const;
}
