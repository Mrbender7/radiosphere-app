import { usePlayer } from "@/contexts/PlayerContext";
import shibaAnimated from "@/assets/shiba.webp";
import shibaStatic from "@/assets/shiba-frame1.png";

export function ShibaPlayerAnimation() {
  const { isPlaying } = usePlayer();

  return (
    <div className="w-full mx-auto flex items-center justify-center" style={{ maxWidth: 220 }}>
      <img
        src={isPlaying ? shibaAnimated : shibaStatic}
        alt="Shiba"
        style={{ width: "100%", height: "auto" }}
      />
    </div>
  );
}
