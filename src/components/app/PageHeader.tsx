import type { ReactNode } from "react";
import { NotificationsBell } from "./NotificationsBell";

// Celular e tablet: faixa verde centralizada. Desktop (lg): cabeçalho claro, alinhado à esquerda.
export function PageHeader({ eyebrow, title, children }: { eyebrow: string; title: ReactNode; children?: ReactNode }) {
  return (
    <header className="relative flex flex-col items-center gap-1.5 rounded-b-[32px] bg-brand px-6 pt-6 pb-10 lg:items-start lg:rounded-none lg:bg-transparent lg:px-5 lg:pt-10 lg:pb-6">
      <div className="absolute top-3 right-3 lg:top-9 lg:right-5 lg:[&_button:hover]:bg-brand/10 lg:[&_button]:text-brand">
        <NotificationsBell />
      </div>
      <span className="text-[13px] font-semibold tracking-[3px] text-brand-soft lg:text-xs lg:text-brand">{eyebrow}</span>
      <span className="text-center font-serif text-[34px] leading-tight text-primary-foreground lg:text-left lg:font-sans lg:text-[32px] lg:font-medium lg:text-foreground">{title}</span>
      {children}
    </header>
  );
}
