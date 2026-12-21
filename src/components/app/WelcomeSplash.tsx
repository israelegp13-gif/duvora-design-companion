import { useEffect, useState } from "react";

type WelcomeSplashProps = {
  onComplete: () => void;
};

export function WelcomeSplash({ onComplete }: WelcomeSplashProps) {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(media.matches);
    const duration = media.matches ? 650 : 8_000;
    const timeout = window.setTimeout(onComplete, duration);
    return () => window.clearTimeout(timeout);
  }, [onComplete]);

  return (
    <main
      className={`duvora-welcome fixed inset-0 z-[200] flex min-h-[100svh] items-center justify-center overflow-hidden bg-[#263F36] px-6 text-[#EDE9DF] ${reducedMotion ? "duvora-welcome--reduced" : ""}`}
      role="status"
      aria-live="polite"
      aria-label="Gráfico financeiro em crescimento."
    >
      <div className="duvora-welcome__glow" aria-hidden="true" />
      <svg
        className="duvora-welcome__chart relative z-10 w-full max-w-[min(82vw,520px)]"
        viewBox="0 0 420 250"
        fill="none"
        role="img"
        aria-label="Gráfico de barras e linha em crescimento."
      >
        <defs>
          <linearGradient id="duvora-growth-bars" x1="0" y1="55" x2="0" y2="205" gradientUnits="userSpaceOnUse">
            <stop stopColor="#EDE9DF" />
            <stop offset="1" stopColor="#A9B9A6" />
          </linearGradient>
          <linearGradient id="duvora-growth-line" x1="42" y1="184" x2="374" y2="35" gradientUnits="userSpaceOnUse">
            <stop stopColor="#A9B9A6" />
            <stop offset="1" stopColor="#EDE9DF" />
          </linearGradient>
        </defs>
        <path d="M30 208H390" stroke="#A9B9A6" strokeOpacity=".32" strokeWidth="1.5" />
        <path d="M30 158H390M30 108H390M30 58H390" stroke="#A9B9A6" strokeOpacity=".13" strokeDasharray="4 8" />
        <g fill="url(#duvora-growth-bars)">
          <rect className="duvora-growth-bar bar-one" x="58" y="174" width="34" height="34" rx="5" />
          <rect className="duvora-growth-bar bar-two" x="118" y="151" width="34" height="57" rx="5" />
          <rect className="duvora-growth-bar bar-three" x="178" y="124" width="34" height="84" rx="5" />
          <rect className="duvora-growth-bar bar-four" x="238" y="91" width="34" height="117" rx="5" />
          <rect className="duvora-growth-bar bar-five" x="298" y="58" width="34" height="150" rx="5" />
        </g>
        <path
          className="duvora-growth-line"
          d="M48 166C91 159 103 151 135 137C166 124 187 119 205 106C239 83 260 85 285 66C316 43 340 43 374 24"
          stroke="url(#duvora-growth-line)"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <circle className="duvora-growth-point" cx="374" cy="24" r="7" fill="#C98F72" stroke="#EDE9DF" strokeWidth="2" />
      </svg>

      <style>{`
        .duvora-welcome { animation: duvora-welcome-in 500ms ease-out both; }
        .duvora-welcome__glow { position:absolute; width:min(90vw,680px); aspect-ratio:1; border-radius:50%; background:radial-gradient(circle,rgba(169,185,166,.16),rgba(38,63,54,0) 68%); }
        .duvora-growth-bar { opacity:0; transform-box:fill-box; transform-origin:bottom; transform:scaleY(0); animation:duvora-bar-grow 900ms cubic-bezier(.22,1,.36,1) forwards; }
        .bar-one { animation-delay:350ms; }
        .bar-two { animation-delay:1050ms; }
        .bar-three { animation-delay:1750ms; }
        .bar-four { animation-delay:2450ms; }
        .bar-five { animation-delay:3150ms; }
        .duvora-growth-line { stroke-dasharray:520; stroke-dashoffset:520; animation:duvora-line-grow 3900ms 3300ms cubic-bezier(.22,1,.36,1) forwards; }
        .duvora-growth-point { opacity:0; transform:scale(.4); transform-origin:374px 24px; animation:duvora-point-appear 700ms 6900ms cubic-bezier(.22,1,.36,1) forwards; }
        .duvora-welcome--reduced .duvora-growth-bar { opacity:1; transform:scaleY(1); }
        .duvora-welcome--reduced .duvora-growth-line { stroke-dashoffset:0; }
        .duvora-welcome--reduced .duvora-growth-point { opacity:1; transform:scale(1); }
        @keyframes duvora-welcome-in { from {opacity:0} to {opacity:1} }
        @keyframes duvora-bar-grow { from {opacity:0; transform:scaleY(0)} to {opacity:1; transform:scaleY(1)} }
        @keyframes duvora-line-grow { to {stroke-dashoffset:0} }
        @keyframes duvora-point-appear { 0% {opacity:0; transform:scale(.4)} 75% {opacity:1; transform:scale(1.2)} 100% {opacity:1; transform:scale(1)} }
        @media (prefers-reduced-motion: reduce) { .duvora-welcome *, .duvora-welcome *::before, .duvora-welcome *::after { animation:none !important; transition:none !important; } }
      `}</style>
    </main>
  );
}
