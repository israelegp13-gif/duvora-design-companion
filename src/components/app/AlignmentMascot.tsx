import type { ProfileId } from "@/lib/alignment";

export function AlignmentMascot({ profile, children = 0, size = 112 }: { profile: ProfileId; children?: number; size?: number }) {
  const color = `var(--profile-${profile})`;
  const common = { fill: color, stroke: "var(--brand)", strokeWidth: 1.5 };
  return (
    <div className="flex flex-col items-center" aria-hidden="true">
      <svg width={size} height={size} viewBox="0 0 120 120" role="img">
        {profile === "caregivers" && <circle cx="60" cy="54" r="40" {...common} />}
        {profile === "equal" && <rect x="20" y="14" width="80" height="80" rx="24" {...common} />}
        {profile === "balanced" && <path d="M60 8 105 54 60 100 15 54Z" {...common} />}
        {profile === "explorers" && <path d="M60 8c29 0 43 20 39 47-3 20-13 30-22 40-5 6-10-2-17-2s-12 8-18 2c-9-10-20-20-23-40C15 28 31 8 60 8Z" {...common} />}
        <ellipse cx="46" cy="51" rx="4" ry="6" fill="var(--brand)" />
        <ellipse cx="74" cy="51" rx="4" ry="6" fill="var(--brand)" />
        <path d="M49 68c6 7 16 7 22 0" fill="none" stroke="var(--brand)" strokeWidth="3" strokeLinecap="round" />
        <circle cx="35" cy="62" r="5" fill="var(--card)" opacity=".45" />
        <circle cx="85" cy="62" r="5" fill="var(--card)" opacity=".45" />
      </svg>
      {children > 0 && (
        <div className="-mt-2 flex items-end justify-center gap-1" aria-label={`${children} ${children === 1 ? "filho" : "filhos"}`}>
          {Array.from({ length: Math.min(children, 4) }, (_, index) => (
            <svg key={index} width={children >= 4 && index === 3 ? 28 : 24} height={children >= 4 && index === 3 ? 28 : 24} viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10" fill={color} stroke="var(--brand)" strokeWidth="1" />
              <circle cx="9" cy="11" r="1.3" fill="var(--brand)" /><circle cx="15" cy="11" r="1.3" fill="var(--brand)" />
            </svg>
          ))}
        </div>
      )}
    </div>
  );
}
