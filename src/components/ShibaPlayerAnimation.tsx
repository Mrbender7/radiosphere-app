import { useEffect, useRef } from "react";
import { usePlayer } from "@/contexts/PlayerContext";
import listeningVideo from "@/assets/radio-listening-loop.webm.asset.json";
import listeningPoster from "@/assets/radio-listening-poster.webp.asset.json";

export function ShibaPlayerAnimation({ suspended = false }: { suspended?: boolean }) {
  const { isPlaying } = usePlayer();
  const videoRef = useRef<HTMLVideoElement>(null);
  const active = isPlaying && !suspended;

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.playbackRate = 1.5;
    if (active) {
      v.play().catch(() => {});
    } else {
      v.pause();
    }
  }, [active]);

  return (
    <div className="w-full max-w-[99px] aspect-square mx-auto flex items-center justify-center overflow-hidden">
      <video
        ref={videoRef}
        src={listeningVideo.url}
        poster={listeningPoster.url}
        muted
        loop
        playsInline
        preload="auto"
        className="block w-full h-full object-cover"
      />
    </div>
  );
}
