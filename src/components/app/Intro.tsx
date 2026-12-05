import { useEffect, useState } from "react";
import { Logo } from "./Logo";

export const INTRO_KEY = "duvora_intro_seen";

const STEPS = [
  { tag: "JUNTOS", title: "Finanças a dois, num só lugar", text: "Receitas e despesas do casal reunidas e atualizadas nos dois celulares." },
  { tag: "CLAREZA", title: "Saibam para onde vai cada real", text: "Categorias e gráficos mostram onde o dinheiro de vocês está indo." },
  { tag: "PREVISÃO", title: "Vejam quanto vai sobrar", text: "A previsão do saldo ajuda a planejar os próximos dias sem surpresas." },
];

function Art({ i }: { i: number }) {
  if (i === 0) return <div className="relative h-40 w-56"><span className="absolute left-4 top-4 size-32 rounded-full border-[6px] border-cream animate-float" /><span className="absolute right-4 top-4 size-32 rounded-full border-[6px] border-brand-mint animate-float [animation-delay:400ms]" /></div>;
  if (i === 1) return <div className="flex h-40 items-end gap-3">{[55, 90, 70, 120, 85].map((h, k) => <span key={k} className="w-8 origin-bottom rounded-t-xl bg-cream animate-grow" style={{ height: h, animationDelay: `${k * 120}ms`, opacity: k === 3 ? 1 : 0.55 }} />)}</div>;
  return <svg width="220" height="160" viewBox="0 0 220 160" fill="none"><path d="M10 130 C60 120 70 70 110 80 S170 30 210 20" className="stroke-cream animate-draw" strokeWidth="6" strokeLinecap="round" pathLength={1} /><circle cx="210" cy="20" r="9" className="fill-terracotta animate-pop [animation-delay:900ms]" /></svg>;
}

export function Intro({ onDone }: { onDone: () => void }) {
  const [splash, setSplash] = useState(true);
  const [step, setStep] = useState(0);
  useEffect(() => { const t = setTimeout(() => setSplash(false), 1800); return () => clearTimeout(t); }, []);
  const finish = () => { localStorage.setItem(INTRO_KEY, "1"); onDone(); };

  if (splash)
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-5 bg-brand text-cream">
        <Logo size={120} className="animate-pop" />
        <h1 className="font-serif text-[44px] leading-none animate-rise [animation-delay:350ms]">Duvora</h1>
        <p className="text-sm tracking-[3px] text-brand-soft animate-rise [animation-delay:600ms]">FINANÇAS A DOIS</p>
      </main>
    );

  const s = STEPS[step]!;
  const last = step === STEPS.length - 1;
  return (
    <main className="min-h-screen bg-brand text-cream">
      <div className="mx-auto flex min-h-screen w-full max-w-[480px] flex-col px-6 pt-6 pb-8">
        <div className="flex items-center justify-between">
          <Logo size={40} />
          {!last && <button type="button" onClick={finish} className="min-h-11 px-2 text-sm font-semibold text-brand-soft">Pular</button>}
        </div>
        <div key={step} className="flex flex-1 flex-col items-center justify-center gap-8 text-center">
          <div className="animate-pop"><Art i={step} /></div>
          <div className="flex flex-col gap-3 animate-rise">
            <span className="text-[13px] font-semibold tracking-[3px] text-brand-mint">{s.tag}</span>
            <h2 className="font-serif text-[32px] leading-tight">{s.title}</h2>
            <p className="mx-auto max-w-[320px] text-brand-soft">{s.text}</p>
          </div>
        </div>
        <div className="flex justify-center gap-2 pb-6">
          {STEPS.map((_, k) => <span key={k} className={`h-2 rounded-full transition-all duration-500 ${k === step ? "w-7 bg-cream" : "w-2 bg-brand-soft/40"}`} />)}
        </div>
        <button type="button" onClick={() => (last ? finish() : setStep(step + 1))} className="min-h-14 rounded-2xl bg-cream text-base font-bold text-brand transition-transform active:scale-95">
          {last ? "Começar" : "Próximo"}
        </button>
      </div>
    </main>
  );
}
