import { usePlayer } from "@/contexts/PlayerContext";
import shibaSvg from "@/assets/shiba.svg";

export function ShibaPlayerAnimation() {
  const { isPlaying } = usePlayer();

  return (
    <div className="w-full mx-auto flex items-center justify-center" style={{ maxWidth: 220 }}>
      <img
        src={shibaSvg}
        alt="Shiba"
        className={isPlaying ? "shiba-walk" : "shiba-breathe"}
        style={{ width: "100%", height: "auto" }}
      />
    </div>
  );
}
