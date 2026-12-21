import { useEffect, useState } from "react";
import { Logo } from "@/components/app/Logo";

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
      aria-label="Bem-vindos ao Duvora. Planos que crescem juntos."
    >
      <div className="duvora-welcome__glow" aria-hidden="true" />
      <div className="duvora-welcome__content relative z-10 flex w-full max-w-md flex-col items-center text-center">
        <div className="duvora-welcome__brand flex flex-col items-center">
          <Logo size={92} className="text-[#EDE9DF]" />
          <span className="mt-3 font-[Manrope] text-[30px] font-semibold tracking-[-0.05em]">duvora</span>
        </div>

        <svg
          className="duvora-welcome__story mt-5 w-full max-w-[340px]"
          viewBox="0 0 340 190"
          fill="none"
          role="img"
          aria-label="Um gráfico cresce enquanto duas pessoas caminham juntas em direção a uma viagem."
        >
          <defs>
            <linearGradient id="duvora-growth-line" x1="40" y1="142" x2="286" y2="32" gradientUnits="userSpaceOnUse">
              <stop stopColor="#A9B9A6" />
              <stop offset="1" stopColor="#EDE9DF" />
            </linearGradient>
          </defs>
          <path d="M30 148H310" stroke="#A9B9A6" strokeOpacity=".22" strokeWidth="1.5" />
          <path d="M30 108H310M30 68H310" stroke="#A9B9A6" strokeOpacity=".12" strokeDasharray="3 7" />
          <path className="duvora-welcome__chart" d="M38 132C78 126 85 111 119 113C151 115 160 81 194 84C226 87 240 49 291 34" stroke="url(#duvora-growth-line)" strokeWidth="4" strokeLinecap="round" />
          <path className="duvora-welcome__chart-fill" d="M38 132C78 126 85 111 119 113C151 115 160 81 194 84C226 87 240 49 291 34V148H38V132Z" fill="#A9B9A6" fillOpacity=".12" />
          <circle className="duvora-welcome__chart-dot" cx="291" cy="34" r="6" fill="#C98F72" stroke="#EDE9DF" strokeWidth="2" />

          <g className="duvora-welcome__couple">
            <path d="M104 155C126 145 151 145 174 155" stroke="#A9B9A6" strokeWidth="2" strokeLinecap="round" opacity=".7" />
            <g className="duvora-welcome__person-one">
              <circle cx="126" cy="119" r="8" fill="#C98F72" />
              <path d="M119 132C115 140 116 149 121 155M133 132C139 139 139 148 135 155M121 135L110 145M132 136L142 145" stroke="#EDE9DF" strokeWidth="5" strokeLinecap="round" />
            </g>
            <g className="duvora-welcome__person-two">
              <circle cx="153" cy="116" r="8" fill="#A9B9A6" />
              <path d="M146 129C142 138 144 148 149 155M160 129C166 137 166 147 162 155M147 134L138 143M159 134L169 143" stroke="#EDE9DF" strokeWidth="5" strokeLinecap="round" />
            </g>
          </g>

          <g className="duvora-welcome__trip" transform="translate(250 111)">
            <circle cx="24" cy="24" r="22" fill="#EDE9DF" fillOpacity=".1" stroke="#A9B9A6" strokeOpacity=".45" />
            <path d="M10 27L36 19L29 28L31 36L26 33L22 26L13 30L10 27Z" fill="#C98F72" />
            <path d="M18 11C21 7 27 7 30 11" stroke="#A9B9A6" strokeWidth="1.5" strokeLinecap="round" />
          </g>
          <path className="duvora-welcome__spark" d="M73 57L76 64L83 67L76 70L73 77L70 70L63 67L70 64L73 57Z" fill="#C98F72" />
          <circle className="duvora-welcome__spark-two" cx="221" cy="20" r="3" fill="#A9B9A6" />
        </svg>

        <p className="duvora-welcome__message mt-1 max-w-[290px] font-[Manrope] text-[21px] font-semibold leading-snug tracking-[-0.025em]">
          Planos que crescem. <span className="text-[#C98F72]">Sonhos que se realizam juntos.</span>
        </p>
        <span className="duvora-welcome__caption mt-3 text-[10px] font-semibold tracking-[0.22em] text-[#A9B9A6]">
          DUAS VIDAS. UM CAMINHO EM COMUM.
        </span>
      </div>

      <style>{`
        .duvora-welcome { animation: duvora-welcome-in 693ms ease-out both; }
        .duvora-welcome__glow { position:absolute; width:min(90vw,620px); aspect-ratio:1; border-radius:50%; background:radial-gradient(circle,rgba(169,185,166,.15),rgba(38,63,54,0) 68%); }
        .duvora-welcome__brand { animation: duvora-brand-in 1387ms cubic-bezier(.22,1,.36,1) both; }
        .duvora-welcome__story { overflow:visible; }
        .duvora-welcome__chart { stroke-dasharray:360; stroke-dashoffset:360; animation: duvora-draw 2800ms 1120ms cubic-bezier(.22,1,.36,1) forwards; }
        .duvora-welcome__chart-fill { opacity:0; animation:duvora-fade 1333ms 2800ms ease-out forwards; }
        .duvora-welcome__chart-dot { opacity:0; transform:scale(.5); transform-origin:291px 34px; animation:duvora-pop 960ms 3653ms cubic-bezier(.22,1,.36,1) forwards; }
        .duvora-welcome__couple { animation:duvora-walk-in 2933ms 1867ms cubic-bezier(.22,1,.36,1) both; }
        .duvora-welcome__person-one { animation:duvora-step 1120ms 2267ms ease-in-out 2 alternate; transform-origin:126px 145px; }
        .duvora-welcome__person-two { animation:duvora-step 1120ms 2827ms ease-in-out 2 alternate; transform-origin:153px 145px; }
        .duvora-welcome__trip { opacity:0; animation:duvora-pop 1227ms 4133ms cubic-bezier(.22,1,.36,1) forwards; }
        .duvora-welcome__spark { opacity:0; animation:duvora-pop 1120ms 3147ms cubic-bezier(.22,1,.36,1) forwards; transform-origin:73px 67px; }
        .duvora-welcome__spark-two { opacity:0; animation:duvora-fade 1067ms 3867ms ease-out forwards; }
        .duvora-welcome__message { opacity:0; animation:duvora-rise 1387ms 4667ms cubic-bezier(.22,1,.36,1) forwards; }
        .duvora-welcome__caption { opacity:0; animation:duvora-fade 1200ms 5467ms ease-out forwards; }
        .duvora-welcome--reduced *, .duvora-welcome--reduced *::before, .duvora-welcome--reduced *::after { animation:none !important; transition:none !important; }
        .duvora-welcome--reduced .duvora-welcome__message, .duvora-welcome--reduced .duvora-welcome__caption, .duvora-welcome--reduced .duvora-welcome__trip, .duvora-welcome--reduced .duvora-welcome__chart-fill, .duvora-welcome--reduced .duvora-welcome__chart-dot, .duvora-welcome--reduced .duvora-welcome__spark, .duvora-welcome--reduced .duvora-welcome__spark-two { opacity:1; }
        @keyframes duvora-welcome-in { from {opacity:0} to {opacity:1} }
        @keyframes duvora-brand-in { from {opacity:0; transform:translateY(12px) scale(.94)} to {opacity:1; transform:translateY(0) scale(1)} }
        @keyframes duvora-draw { to {stroke-dashoffset:0} }
        @keyframes duvora-fade { to {opacity:1} }
        @keyframes duvora-pop { 0% {opacity:0; transform:scale(.55)} 75% {opacity:1; transform:scale(1.08)} 100% {opacity:1; transform:scale(1)} }
        @keyframes duvora-walk-in { from {opacity:0; transform:translate(-20px,12px)} to {opacity:1; transform:translate(0,0)} }
        @keyframes duvora-step { from {transform:rotate(-5deg)} to {transform:rotate(5deg)} }
        @keyframes duvora-rise { from {opacity:0; transform:translateY(9px)} to {opacity:1; transform:translateY(0)} }
        @media (prefers-reduced-motion: reduce) { .duvora-welcome *, .duvora-welcome *::before, .duvora-welcome *::after { animation:none !important; transition:none !important; } }
      `}</style>
    </main>
  );
}
