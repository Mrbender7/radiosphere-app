import { stationPlaceholder } from "@/lib/stationArtwork";
import cassetteShell from "@/assets/timeback-cassette-shell.webp.asset.json";

interface CassetteAnimationProps {
  duration: number;
  maxDuration?: number;
  stationName?: string;
  stationLogo?: string;
  size?: "small" | "large";
  isSpinning?: boolean;
  isRecording?: boolean;
}

export function CassetteAnimation({
  stationName = "Radio Sphere", stationLogo,
  size = "small", isSpinning = true, isRecording = false,
}: CassetteAnimationProps) {
  // Stable durations (slightly faster while recording) prevent per-second CSS phase jumps.
  const speeds = isRecording ? [2.2, 1.8] : [3.2, 2.6];

  return (
    <div className={`w-full ${size === "large" ? "max-w-[360px]" : "max-w-56"}`}>
      <div className="timeback-cassette relative aspect-[20/13] w-full" data-testid="timeback-cassette">
        <img src={cassetteShell.url} alt="" draggable={false} className="timeback-cassette-shell absolute inset-0 h-full w-full object-contain pointer-events-none" />
        {/* The label and mechanics remain live, independent of the shell artwork. */}
        <div className="absolute left-[11%] right-[11%] top-[11%] h-[18%] flex items-center justify-center px-2">
          <span className="timeback-cassette-label text-center text-[11px] font-bold tracking-[0.08em] uppercase line-clamp-2 leading-relaxed" dir="auto">
            {stationName}
          </span>
        </div>
        <div className="absolute left-[17%] right-[17%] top-[39%] h-[22%] flex items-center justify-between">
          <div aria-hidden="true" className="timeback-tape-path absolute inset-x-[8%] top-1/2 h-[24%]" />
          {speeds.map((speed, index) => (
            <div key={index} data-testid={`timeback-reel-${index}`}
              className="timeback-reel cassette-reel-spin relative h-full aspect-square rounded-full"
              style={{ animationDuration: `${speed}s`, animationPlayState: isSpinning ? "running" : "paused" }}
              aria-hidden="true">
              <div className="timeback-reel-hub absolute inset-[34%] rounded-full" />
              {[0, 60, 120, 180, 240, 300].map(angle => (
                <div key={angle} className="timeback-reel-spoke absolute left-[46%] top-[8%] w-[8%] h-[25%] rounded-sm"
                  style={{ transform: `rotate(${angle}deg)`, transformOrigin: "50% 168%" }} />
              ))}
            </div>
          ))}
          {size === "large" && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <img src={stationLogo?.replace(/^http:\/\//, "https://") || stationPlaceholder} alt="" draggable={false}
                className="timeback-station-logo h-[78%] aspect-square rounded-full object-cover"
                onError={event => {
                  const image = event.currentTarget;
                  image.onerror = null;
                  if (image.dataset.fallback) { image.style.visibility = "hidden"; return; }
                  image.dataset.fallback = "true";
                  image.src = stationPlaceholder;
                }} />
            </div>
          )}
        </div>
        {isRecording && <span aria-hidden="true" className="absolute right-[12%] bottom-[14%] h-2 w-2 rounded-full bg-destructive rec-blink" />}
      </div>
    </div>
  );
}