import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";

export function JoinByCode() {
  const [code, setCode] = useState("");
  const navigate = useNavigate();
  const clean = code.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (clean.length >= 6) navigate({ to: "/convite/$code", params: { code: clean } });
      }}
    >
      <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Código recebido" aria-label="Código do convite" className="min-h-12 min-w-0 flex-1 rounded-2xl bg-cream px-4 uppercase tracking-[2px] text-foreground outline-hidden" />
      <button type="submit" disabled={clean.length < 6} className="min-h-12 shrink-0 rounded-2xl border-2 border-brand px-4 font-bold text-brand disabled:opacity-50">Entrar</button>
    </form>
  );
}
