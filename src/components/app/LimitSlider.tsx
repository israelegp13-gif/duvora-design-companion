import { useEffect, useRef, useState } from "react";
import { brl, centsToPos, posToCents, snapCents } from "@/lib/finance";

/** Tone color for a tightness ratio: sage up to 70%, amber up to 90%, terracotta beyond. */
export function toneColor(t: number) {
  if (t <= 0.7) return "var(--ok)";
  if (t <= 0.9) return `color-mix(in oklch, var(--warn) ${Math.round(((t - 0.7) / 0.2) * 100)}%, var(--ok))`;
  if (t <= 1) return `color-mix(in oklch, var(--terracotta) ${Math.round(((t - 0.9) / 0.1) * 100)}%, var(--warn))`;
  return "var(--terracotta)";
}

/** Smoothly tweens a number toward its target. */
export function useTween(target: number, ms = 280) {
  const [v, setV] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      from.current = target;
      setV(target);
      return;
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / ms);
      const val = a + (target - a) * (1 - Math.pow(1 - k, 3));
      from.current = val;
      setV(val);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return Math.round(v);
}

type Props = { value: number; max: number; mid: number; marker: number | undefined; color: string; label: string; onChange: (v: number) => void };

export function LimitSlider({ value, max, mid, marker, color, label, onChange }: Props) {
  const track = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState(false);
  const pos = centsToPos(value, max, mid);
  const emit = (v: number) => {
    if (v !== value) {
      onChange(v);
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) navigator.vibrate?.(4);
    }
  };
  const fromX = (x: number) => {
    const r = track.current?.getBoundingClientRect();
    if (!r || r.width === 0) return;
    emit(Math.min(max, posToCents((x - r.left) / r.width, max, mid)));
  };
  const key = (e: React.KeyboardEvent) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowUp" ? 0.01 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -0.01 : 0;
    if (e.key === "Home") emit(posToCents(0, max, mid));
    else if (e.key === "End") emit(posToCents(1, max, mid));
    else if (d) {
      const step = value < 50000 ? 1000 : value < 200000 ? 5000 : 10000;
      emit(Math.max(1000, Math.min(max, snapCents(value + Math.sign(d) * step * (e.shiftKey ? 5 : 1)))));
    }
    else return;
    e.preventDefault();
  };
  const markerPos = marker ? centsToPos(marker, max, mid) : null;

  return (
    <div className="select-none px-3 pt-8 pb-7">
      <div
        ref={track}
        className="relative flex h-11 touch-none items-center"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDrag(true); fromX(e.clientX); }}
        onPointerMove={(e) => drag && fromX(e.clientX)}
        onPointerUp={() => setDrag(false)}
        onPointerCancel={() => setDrag(false)}
      >
        <div className="absolute inset-x-0 h-3 rounded-full bg-track" />
        <div className="absolute left-0 h-3 rounded-full transition-[background-color] duration-300" style={{ width: `${pos * 100}%`, backgroundColor: color }} />
        {markerPos !== null && (
          <div className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: `${markerPos * 100}%` }}>
            <span className="block h-5 w-0.5 rounded-full bg-foreground/50" />
            <span className="absolute top-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] font-semibold text-muted-foreground">Média {brl(marker ?? 0).replace(",00", "")}</span>
          </div>
        )}
        <div
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-valuemin={1000}
          aria-valuemax={max}
          aria-valuenow={value}
          aria-valuetext={brl(value)}
          onKeyDown={key}
          className={`absolute top-1/2 size-8 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-card shadow-(--shadow-float) outline-hidden transition-transform duration-150 focus-visible:ring-3 focus-visible:ring-ring ${drag ? "scale-125" : ""}`}
          style={{ left: `${pos * 100}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}
