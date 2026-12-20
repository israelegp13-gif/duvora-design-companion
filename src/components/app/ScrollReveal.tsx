import { useEffect, useRef, useState, type ReactNode } from "react";

/** Reveals each history row once as it enters the viewport, without tracking scroll events. */
export function ScrollReveal({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  const element = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = element.current;
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      setVisible(true);
      observer.disconnect();
    }, { threshold: 0.08, rootMargin: "0px 0px -28px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={element}
      data-revealed={visible}
      style={{ transitionDelay: visible ? delay + "ms" : "0ms" }}
      className={"transition-[opacity,transform] duration-500 ease-out motion-reduce:transform-none motion-reduce:transition-none " + (visible ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0")}
    >
      {children}
    </div>
  );
}
