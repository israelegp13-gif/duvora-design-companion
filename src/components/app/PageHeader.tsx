import type { ReactNode } from "react";
import { NotificationsBell } from "./NotificationsBell";

export function PageHeader({ eyebrow, title, children }: { eyebrow: string; title: ReactNode; children?: ReactNode }) {
  return (
    <header className="relative flex flex-col items-center gap-1.5 rounded-b-[32px] bg-brand px-6 pt-6 pb-10">
      <div className="absolute top-3 right-3">
        <NotificationsBell />
      </div>
      <span className="text-[13px] font-semibold tracking-[3px] text-brand-soft">{eyebrow}</span>
      <span className="text-center font-serif text-[34px] leading-tight text-primary-foreground">{title}</span>
      {children}
    </header>
  );
}
