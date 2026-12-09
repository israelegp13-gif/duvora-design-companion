import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, type PropsWithChildren } from "react";

export type AppTheme = "light" | "dark";
const THEME_KEY = "duvora-theme";
const ThemeContext = createContext<{ theme: AppTheme; setTheme: (theme: AppTheme) => void } | null>(null);

function readTheme(): AppTheme {
  try {
    return window.localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

function applyTheme(theme: AppTheme, animate: boolean, timer: { current: number | undefined }) {
  const root = document.documentElement;
  window.clearTimeout(timer.current);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (animate && !reduceMotion) {
    root.classList.add("theme-transition");
    timer.current = window.setTimeout(() => root.classList.remove("theme-transition"), 480);
  } else {
    root.classList.remove("theme-transition");
  }
  root.classList.toggle("dark", theme === "dark");
}

export function ThemeProvider({ children }: PropsWithChildren) {
  const [theme, setThemeState] = useState<AppTheme>(readTheme);
  const timer = useRef<number | undefined>(undefined);
  const setTheme = useCallback((next: AppTheme) => {
    applyTheme(next, true, timer);
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch {
      // Keep the selection active for this session when storage is unavailable.
    }
    setThemeState(next);
  }, []);

  useLayoutEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  useLayoutEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== THEME_KEY || (event.newValue !== "light" && event.newValue !== "dark")) return;
      applyTheme(event.newValue, true, timer);
      setThemeState(event.newValue);
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.clearTimeout(timer.current);
    };
  }, []);

  const value = useMemo(() => ({ theme, setTheme }), [theme, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useAppTheme must be used inside ThemeProvider");
  return value;
}
