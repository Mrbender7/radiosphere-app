import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { getHorizontalOverflow, type HorizontalOverflow } from "@/lib/horizontalOverflow";
import { cn } from "@/lib/utils";

interface HorizontalScrollGlowProps {
  children: ReactNode;
  className?: string;
}

const HIDDEN: HorizontalOverflow = { left: false, right: false };

/** Keeps a single-line horizontal scroller and lights only its hidden edges. */
export function HorizontalScrollGlow({ children, className }: HorizontalScrollGlowProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState<HorizontalOverflow>(HIDDEN);

  const check = useCallback(() => {
    const element = scrollRef.current;
    if (!element) return;
    const direction = getComputedStyle(element).direction === "rtl" ? "rtl" : "ltr";
    const next = getHorizontalOverflow(
      element.scrollLeft,
      element.clientWidth,
      element.scrollWidth,
      direction,
    );
    setOverflow(previous => (
      previous.left === next.left && previous.right === next.right ? previous : next
    ));
  }, []);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;

    check();
    element.addEventListener("scroll", check, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(check);
    observer?.observe(element);
    Array.from(element.children).forEach(child => observer?.observe(child));
    void document.fonts?.ready.then(check);

    return () => {
      element.removeEventListener("scroll", check);
      observer?.disconnect();
    };
  }, [check, children]);

  return (
    <div className="relative -mx-4">
      <div
        ref={scrollRef}
        className={cn("flex gap-2 overflow-x-auto px-4 scrollbar-hide", className)}
      >
        {children}
      </div>
      {(["left", "right"] as const).map(side => (
        <span
          key={side}
          aria-hidden="true"
          data-scroll-glow={side}
          data-visible={overflow[side] ? "true" : "false"}
          className={cn(
            "pointer-events-none absolute inset-y-0 z-10 w-12 transition-opacity duration-200",
            side === "left" ? "left-0" : "right-0",
            overflow[side] ? "opacity-100" : "opacity-0",
          )}
          style={{
            background: `radial-gradient(ellipse at ${side === "left" ? "0%" : "100%"} 50%, hsl(var(--brand-violet) / 0.48) 0%, hsl(var(--primary) / 0.22) 38%, transparent 72%)`,
            filter: "blur(3px)",
          }}
        />
      ))}
    </div>
  );
}
