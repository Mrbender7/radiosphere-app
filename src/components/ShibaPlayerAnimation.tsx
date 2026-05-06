import { useEffect, useRef } from "react";
import { usePlayer } from "@/contexts/PlayerContext";
import shibaVideo from "@/assets/shiba-vibe.webm";
import shibaPoster from "@/assets/shiba-frame1.png";

export function ShibaPlayerAnimation() {
  const { isPlaying } = usePlayer();
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (isPlaying) {
      v.play().catch(() => {});
    } else {
      v.pause();
      v.currentTime = 0;
    }
  }, [isPlaying]);

  return (
    <div className="w-full mx-auto flex items-center justify-center" style={{ maxWidth: 220 }}>
      <video
        ref={videoRef}
        src={shibaVideo}
        poster={shibaPoster}
        muted
        loop
        playsInline
        preload="auto"
        style={{ width: "100%", height: "auto", display: "block" }}
      />
    </div>
  );
}
