import { useEffect, useSyncExternalStore } from "react";

export type DeviceType = "mobile" | "tablet" | "desktop";

// Mesmos pontos de corte do Tailwind (md = 768px, lg = 1024px) e do use-mobile.
export const TABLET_MIN_WIDTH = 768;
export const DESKTOP_MIN_WIDTH = 1024;

const QUERIES = [
  `(min-width: ${TABLET_MIN_WIDTH}px)`,
  `(min-width: ${DESKTOP_MIN_WIDTH}px)`,
  "(hover: none) and (pointer: coarse)",
] as const;

const SERVER_SNAPSHOT = "mobile|mouse";

function subscribe(onChange: () => void) {
  const lists = QUERIES.map((query) => window.matchMedia(query));
  lists.forEach((list) => list.addEventListener("change", onChange));
  return () => lists.forEach((list) => list.removeEventListener("change", onChange));
}

/** Classifica o aparelho a partir das três consultas de mídia. */
export function classifyDevice(tablet: boolean, desktop: boolean, touch: boolean): string {
  const type: DeviceType = desktop ? "desktop" : tablet ? "tablet" : "mobile";
  return type + "|" + (touch ? "touch" : "mouse");
}

function getSnapshot(): string {
  const [tablet, desktop, touch] = QUERIES.map((query) => window.matchMedia(query).matches);
  return classifyDevice(!!tablet, !!desktop, !!touch);
}

/**
 * Identifica o tipo de dispositivo pelo tamanho da tela e pelo tipo de entrada
 * (toque ou mouse). Não usa user-agent: ele erra com iPad em modo desktop, janelas
 * redimensionadas e telas dobráveis.
 */
export function useDevice() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, () => SERVER_SNAPSHOT);
  const [type, input] = snapshot.split("|") as [DeviceType, "touch" | "mouse"];
  return {
    type,
    isMobile: type === "mobile",
    isTablet: type === "tablet",
    isDesktop: type === "desktop",
    isTouch: input === "touch",
  };
}

/** Expõe o dispositivo como data-device e data-input no <html>, para uso em CSS e depuração. */
export function useDeviceAttributes() {
  const { type, isTouch } = useDevice();
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-device", type);
    root.setAttribute("data-input", isTouch ? "touch" : "mouse");
  }, [type, isTouch]);
}
