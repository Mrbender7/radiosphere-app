import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";

/** Only the text moves; the song icon and the surrounding player stay fixed. */
export function SongTitleMarquee({ text, centered = false }: { text: string; centered?: boolean }) {
  const containerRef = useRef<HTMLSpanElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [distance, setDistance] = useState(0);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const content = textRef.current;
    if (!container || !content) return;
    let active = true;
    const measure = () => {
      if (!active) return;
      const width = content.getBoundingClientRect().width;
      setDistance(width > container.clientWidth ? width + 24 : 0);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    observer.observe(content);
    measure();
    void document.fonts.ready.then(measure);
    return () => { active = false; observer.disconnect(); };
  }, [text]);

  const style = distance > 0 ? {
    "--song-scroll-distance": `${distance}px`,
    "--song-scroll-duration": `${distance / 40}s`,
  } as CSSProperties : undefined;

  return (
    <span ref={containerRef} className={`song-title-window block min-w-0 overflow-hidden ${centered ? "max-w-full" : "flex-1"}`} title={text}>
      <span className="sr-only">{text}</span>
      <span key={text} aria-hidden="true" dir="ltr" className={`song-title-track inline-flex w-max items-center whitespace-nowrap ${distance > 0 ? "song-title-scrolling" : ""}`} style={style}>
        <span ref={textRef} dir="auto">{text}</span>
        {distance > 0 && <span className="song-title-repeat ps-6" dir="auto">{text}</span>}
      </span>
    </span>
  );
}