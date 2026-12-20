export function AlignmentAura({ size = "sm" }: { size?: "sm" | "lg" }) {
  const dimension = size === "lg" ? 116 : 64;
  return <div className={`relative grid shrink-0 place-items-center ${size === "lg" ? "h-32 w-32" : "h-16 w-16"}`} role="img" aria-label="Aura, companheira do DUVORA">
    <span className="absolute inset-[8%] rounded-full border border-[#A9B9A6]/70 motion-safe:animate-[spin_18s_linear_infinite] motion-reduce:animate-none" />
    <span className="absolute inset-[19%] rounded-full bg-[#A9B9A6]/20 blur-md" />
    <svg width={dimension} height={dimension} viewBox="0 0 120 120" className="relative drop-shadow-[0_5px_16px_rgba(38,63,54,.16)]">
      <defs><radialGradient id="aura-core" cx="35%" cy="28%" r="75%"><stop offset="0%" stopColor="#F7F3E9"/><stop offset="58%" stopColor="#A9B9A6"/><stop offset="100%" stopColor="#263F36"/></radialGradient></defs>
      <path d="M60 12c18 7 37 24 39 44 2 21-17 46-38 51-18 4-41-12-43-33C15 51 35 19 60 12Z" fill="url(#aura-core)"/>
      <path d="M28 51c-8-15-2-28 9-34M91 70c13 5 16 17 10 27" fill="none" stroke="#C98F72" strokeWidth="2" strokeLinecap="round" opacity=".8"/>
      <ellipse cx="46" cy="55" rx="3.5" ry="5" fill="#263F36"/><ellipse cx="72" cy="55" rx="3.5" ry="5" fill="#263F36"/>
      <path d="M49 72c6 5 14 5 20 0" fill="none" stroke="#263F36" strokeWidth="2.5" strokeLinecap="round"/>
      <circle cx="23" cy="34" r="3" fill="#C98F72"/><circle cx="97" cy="31" r="2" fill="#EDE9DF"/><circle cx="91" cy="94" r="3" fill="#C98F72"/>
    </svg>
  </div>;
}