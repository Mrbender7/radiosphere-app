import { useLayoutEffect, useRef, useState } from "react";

/** Fit the brand into its grid column, including Android's enlarged text. */
export function SettingsBrandTitle() {
  const containerRef = useRef<HTMLHeadingElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const measure = measureRef.current;
    if (!container || !measure) return;
    let active = true;
    const fit = () => {
      if (!active) return;
      const width = measure.getBoundingClientRect().width;
      setScale(width > 0 ? Math.min(1, Math.max(0, container.clientWidth - 2) / width) : 1);
    };
    const observer = new ResizeObserver(fit);
    observer.observe(container);
    observer.observe(measure);
    fit();
    void document.fonts.ready.then(fit);
    return () => { active = false; observer.disconnect(); };
  }, []);

  return (
    <h1 ref={containerRef} className="settings-brand-title relative min-w-0 text-2xl text-center whitespace-nowrap font-heading font-bold">
      <span ref={measureRef} aria-hidden="true" className="absolute invisible pointer-events-none w-max text-2xl">Radio Sphere</span>
      <span style={{ fontSize: `${1.5 * scale}rem` }}>Radio Sphere</span>
    </h1>
  );
}