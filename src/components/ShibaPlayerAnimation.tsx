import { useEffect, useState } from "react";
import Lottie from "lottie-react";
import { usePlayer } from "@/contexts/PlayerContext";

export function ShibaPlayerAnimation() {
  const { isPlaying } = usePlayer();
  const [walkData, setWalkData] = useState<unknown>(null);
  const [sitData, setSitData] = useState<unknown>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/lottie/shiba-walk.json").then((r) => r.json()).catch(() => null),
      fetch("/lottie/shiba-sit.json").then((r) => r.json()).catch(() => null),
    ]).then(([walk, sit]) => {
      if (cancelled) return;
      setWalkData(walk);
      setSitData(sit);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const data = isPlaying ? walkData : sitData;
  if (!data) return null;

  return (
    <div
      className="w-full mx-auto flex items-center justify-center"
      style={{
        maxWidth: 250,
        filter: "drop-shadow(0 0 10px rgba(138, 43, 226, 0.5))",
      }}
    >
      <Lottie
        animationData={data}
        loop
        autoplay
        style={{ width: "100%", height: "auto" }}
      />
    </div>
  );
}
