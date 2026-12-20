import { useEffect, useState } from "react";
import { Download, Plus, Share2, Smartphone } from "lucide-react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

function isAppleMobile() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function AddToHomeScreen() {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [isApple, setIsApple] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    setIsApple(isAppleMobile());
    const standalone = window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    setIsInstalled(standalone);
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
      setFeedback("DUVORA adicionado à tela inicial.");
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const install = async () => {
    if (!installPrompt) {
      setShowSteps((value) => !value);
      return;
    }
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted") setFeedback("Ótimo! O DUVORA está sendo adicionado.");
    setInstallPrompt(null);
  };

  return (
    <div className="mx-5 mt-5 overflow-hidden rounded-3xl bg-card lg:break-inside-avoid">
      <div className="flex items-start gap-3 px-4 py-4">
        <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-2xl bg-brand/10 text-brand">
          <Smartphone className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-foreground">Criar atalho do App</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Tenha o DUVORA na tela inicial do celular, como qualquer outro aplicativo.
          </p>
          {isInstalled ? (
            <p className="mt-3 text-sm font-medium text-brand">O DUVORA já está instalado neste dispositivo.</p>
          ) : (
            <button
              type="button"
              onClick={install}
              className="mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
            >
              {installPrompt ? <Download className="size-4" /> : isApple ? <Share2 className="size-4" /> : <Plus className="size-4" />}
              {installPrompt ? "Adicionar à tela inicial" : "Ver como adicionar"}
            </button>
          )}
          {feedback && <p role="status" className="mt-2 text-sm text-brand">{feedback}</p>}
        </div>
      </div>
      {showSteps && !isInstalled && (
        <div className="border-t border-track bg-muted/40 px-4 py-4">
          <p className="text-sm font-semibold text-foreground">
            {isApple ? "No iPhone ou iPad" : "No navegador do celular"}
          </p>
          <ol className="mt-2 space-y-2 text-sm leading-relaxed text-muted-foreground">
            {isApple ? (
              <>
                <li className="flex gap-2"><span className="font-semibold text-brand">1.</span> Toque em Compartilhar <Share2 className="mt-0.5 size-4 shrink-0 text-brand" /> no Safari.</li>
                <li className="flex gap-2"><span className="font-semibold text-brand">2.</span> Role as opções e escolha “Adicionar à Tela de Início”.</li>
                <li className="flex gap-2"><span className="font-semibold text-brand">3.</span> Confirme em “Adicionar”. Pronto!</li>
              </>
            ) : (
              <>
                <li className="flex gap-2"><span className="font-semibold text-brand">1.</span> Abra o menu do navegador (⋮ ou ⋯).</li>
                <li className="flex gap-2"><span className="font-semibold text-brand">2.</span> Escolha “Instalar app” ou “Adicionar à tela inicial”.</li>
                <li className="flex gap-2"><span className="font-semibold text-brand">3.</span> Confirme. O ícone do DUVORA aparecerá junto aos seus aplicativos.</li>
              </>
            )}
          </ol>
          {isApple && <p className="mt-3 text-xs text-muted-foreground">No iPhone, faça isso pelo Safari para que a opção apareça.</p>}
        </div>
      )}
    </div>
  );
}
