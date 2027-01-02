import { Award, Sparkles } from "lucide-react";
import { goalMilestones } from "@/lib/finance";

/**
 * Cofre do Sonho: a circular vault in DUVORA deep green/gold that fills with
 * golden bars as the couple saves. Pure CSS/SVG, respects reduced motion.
 * `celebrate` plays a one-shot bar-drop + glow when a contribution lands.
 */
const SLOTS = 20;

export function DreamVault({
  percent,
  name,
  celebrate = false,
  size = 132,
}: {
  percent: number;
  name: string;
  celebrate?: boolean;
  size?: number;
}) {
  const clamped = Math.min(100, Math.max(0, percent));
  const filled = Math.round((clamped / 100) * SLOTS);
  const { reached, next } = goalMilestones(clamped);
  return (
    <div className="flex flex-col items-center gap-2">
      <div
        role="img"
        aria-label={
          "Cofre de " +
          name +
          ": " +
          clamped +
          "% guardado" +
          (reached.length ? ", medalha de " + reached[reached.length - 1] + "% conquistada" : "")
        }
        className={"dream-vault" + (celebrate ? " dream-vault-celebrate" : "")}
        style={{ width: size, height: size }}
      >
        <span aria-hidden="true" className="dream-vault-aura" />
        <span aria-hidden="true" className="dream-vault-ring" />
        <span aria-hidden="true" className="dream-vault-bars">
          {Array.from({ length: SLOTS }, (_, i) => (
            <span
              key={i}
              className={"dream-vault-bar" + (i < filled ? " is-filled" : "")}
              style={{ transitionDelay: i * 35 + "ms" }}
            />
          ))}
        </span>
        <span aria-hidden="true" className="dream-vault-center">
          <strong style={{ fontSize: Math.round(size * 0.17) }}>{clamped}%</strong>
        </span>
        {celebrate && <span aria-hidden="true" className="dream-vault-drop" />}
      </div>
      <div className="flex items-center gap-1.5" aria-hidden="true">
        {[25, 50, 75, 100].map((milestone) => (
          <span
            key={milestone}
            title={"Medalha de " + milestone + "%"}
            className={
              "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold " +
              (reached.includes(milestone as 25 | 50 | 75 | 100)
                ? "bg-[#e6c98b] text-[#5f4a1e]"
                : "bg-track text-muted-foreground")
            }
          >
            <Award className="size-3" />
            {milestone}%
          </span>
        ))}
      </div>
      <p className="flex items-center gap-1 text-center text-[11px] leading-tight text-muted-foreground">
        <Sparkles aria-hidden="true" className="size-3 shrink-0 text-[#b98a2f]" />
        {next ? "Próxima medalha em " + next + "%" : "Cofre completo. Sonho realizado!"}
      </p>
      <style>{`
        .dream-vault{position:relative;flex-shrink:0;border-radius:50%;background:radial-gradient(circle at 50% 38%,#33584a 0%,#263f36 62%,#1b2f28 100%);box-shadow:inset 0 0 0 2px rgba(230,201,139,.35),inset 0 -14px 24px rgba(0,0,0,.35),0 8px 18px rgba(38,63,54,.22);isolation:isolate}
        .dream-vault-ring{position:absolute;inset:7%;border-radius:50%;border:2px solid rgba(230,201,139,.55);box-shadow:inset 0 0 0 1px rgba(0,0,0,.25)}
        .dream-vault-aura{position:absolute;top:6%;right:10%;width:16%;height:16%;border-radius:50%;background:radial-gradient(circle,#ffe9b0 0%,rgba(255,214,120,.55) 45%,transparent 72%);filter:blur(1px);animation:dream-vault-aura 3.4s ease-in-out infinite}
        .dream-vault-bars{position:absolute;inset:17% 15% 15%;display:grid;grid-template-columns:repeat(4,1fr);grid-auto-rows:1fr;gap:5%;align-content:end}
        .dream-vault-bar{border-radius:3px 5px 2px 2px;background:rgba(237,233,223,.13);box-shadow:inset 0 0 0 1px rgba(237,233,223,.08);transition:background .5s ease,transform .5s cubic-bezier(.23,1,.32,1)}
        .dream-vault-bar.is-filled{background:linear-gradient(180deg,#f3d894 0%,#e0b95e 55%,#b98a2f 100%);box-shadow:inset 0 1px 0 rgba(255,246,214,.9),0 2px 4px rgba(0,0,0,.3)}
        .dream-vault-center{position:absolute;inset:0;display:grid;place-items:center;color:#ede9df;text-shadow:0 1px 8px rgba(0,0,0,.55)}
        .dream-vault-center strong{font-size:1.35rem;font-weight:800;letter-spacing:-.02em}
        .dream-vault-drop{position:absolute;left:44%;top:-6%;width:16%;height:9%;border-radius:3px 5px 2px 2px;background:linear-gradient(180deg,#f7e2a4,#d9ad4e);box-shadow:0 3px 8px rgba(0,0,0,.35);animation:dream-vault-drop 1.1s cubic-bezier(.23,1,.32,1) both}
        .dream-vault-celebrate{animation:dream-vault-glow 1.2s ease-out both}
        @keyframes dream-vault-aura{0%,100%{opacity:.65;transform:scale(1)}50%{opacity:1;transform:scale(1.18)}}
        @keyframes dream-vault-drop{0%{transform:translateY(0) rotate(-8deg);opacity:0}25%{opacity:1}70%{transform:translateY(240%) rotate(3deg);opacity:1}100%{transform:translateY(300%) rotate(0);opacity:0}}
        @keyframes dream-vault-glow{0%{box-shadow:inset 0 0 0 2px rgba(230,201,139,.35),0 0 0 0 rgba(230,201,139,.0)}35%{box-shadow:inset 0 0 0 2px rgba(230,201,139,.8),0 0 0 10px rgba(230,201,139,.28)}100%{box-shadow:inset 0 0 0 2px rgba(230,201,139,.35),0 0 0 0 rgba(230,201,139,0)}}
        @media(prefers-reduced-motion:reduce){.dream-vault *,.dream-vault-celebrate{animation:none!important;transition:none!important}}
      `}</style>
    </div>
  );
}
