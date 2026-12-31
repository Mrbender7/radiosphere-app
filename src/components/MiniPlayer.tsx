import { usePlayer } from "@/contexts/PlayerContext";
import { useFavoritesContext } from "@/contexts/FavoritesContext";
import { usePremium } from "@/contexts/PremiumContext";
import { useTranslation } from "@/contexts/LanguageContext";
import { useRef, useEffect, useState } from "react";
import { Heart, Loader2, Cast, Music2 } from "lucide-react";
import { useNowPlaying } from "@/contexts/NowPlayingContext";
import { SongTitleMarquee } from "@/components/SongTitleMarquee";
import { AudioVisualizer } from "@/components/AudioVisualizer";
import { useTvMode } from "@/hooks/useTvMode";
import { EqualizerModal } from "@/components/EqualizerModal";
import { stationPlaceholder } from "@/lib/stationArtwork";

import playButtonAsset from "@/assets/player-play.webp.asset.json";
import pauseButtonAsset from "@/assets/player-pause.png.asset.json";
import equalizerButtonAsset from "@/assets/player-equalizer.png.asset.json";

const MARQUEE_SPEED = 40; // pixels per second — constant speed

export function MiniPlayer() {
  const { currentStation, isPlaying, isBuffering, togglePlay, openFullScreen, isCasting, castDeviceName } = usePlayer();
  const { isFavorite, toggleFavorite } = useFavoritesContext();
  const { isPremium } = usePremium();
  const { t } = useTranslation();
  const { song } = useNowPlaying();
  const tv = useTvMode();
  const [showEqualizer, setShowEqualizer] = useState(false);
  const textContainerRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const [needsMarquee, setNeedsMarquee] = useState(false);
  const [marqueeDuration, setMarqueeDuration] = useState(10);

  useEffect(() => {
    const container = textContainerRef.current;
    const measurer = measureRef.current;
    if (!container || !measurer) return;
    let active = true;
    const check = () => {
      if (active) {
        const textWidth = measurer.getBoundingClientRect().width;
        const containerWidth = container.clientWidth;
        const overflow = textWidth - containerWidth > 1;
        setNeedsMarquee(overflow);
        if (overflow) {
          setMarqueeDuration(textWidth / MARQUEE_SPEED);
        }
      }
    };
    const observer = new ResizeObserver(check);
    observer.observe(container);
    observer.observe(measurer);
    check();
    void document.fonts.ready.then(check);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [currentStation?.name]);

  if (!currentStation) return null;

  const fav = isFavorite(currentStation.id);

  return (
    <div
      data-testid="mini-player"
      className="fixed left-0 right-0 tv:start-[5.5rem] z-30 flex items-center gap-3 px-4 py-2 bg-secondary/80 backdrop-blur-lg border-t border-border cursor-pointer"
      style={{ bottom: tv ? 0 : 'calc(56px + max(env(safe-area-inset-bottom, 0px), 12px))' }}
      onClick={openFullScreen}
      {...(tv ? { tabIndex: 0, role: "button", "data-tv-miniplayer": "", "aria-label": t("player.nowPlaying") } : {})}
    >
      <div className="w-10 h-10 rounded-md bg-accent flex items-center justify-center overflow-hidden flex-shrink-0" style={{ boxShadow: '0 4px 15px -3px hsla(250, 80%, 50%, 0.4), 0 2px 8px -2px hsla(220, 90%, 60%, 0.25)' }}>
        {currentStation.logo ? (
          <img src={currentStation.logo.replace('http://', 'https://')} alt={currentStation.name} className="w-full h-full object-cover" onError={e => { (e.target as HTMLImageElement).src = stationPlaceholder; }} />
        ) : (
          <img src={stationPlaceholder} alt={currentStation.name} className="w-full h-full object-cover" />
        )}
      </div>
      {/* Visualizer between artwork and text */}
      {isPlaying && <AudioVisualizer size="medium" />}
      {/* Text zone */}
      <div className="flex-1 min-w-0">
        {/* Hidden measurer */}
        <span ref={measureRef} className="text-lg font-heading font-bold whitespace-nowrap absolute invisible pointer-events-none">{currentStation.name}</span>
        <div ref={textContainerRef} className="overflow-hidden">
          <p
            className={`text-lg font-heading font-bold bg-gradient-to-r from-[hsl(220,90%,60%)] to-[hsl(280,80%,60%)] bg-clip-text text-transparent whitespace-nowrap ${needsMarquee ? "w-fit animate-marquee" : ""}`}
            style={needsMarquee ? { animationDuration: `${marqueeDuration}s` } : undefined}
          >
            {needsMarquee
              ? <>{currentStation.name}&nbsp;&nbsp;&nbsp;•&nbsp;&nbsp;&nbsp;{currentStation.name}&nbsp;&nbsp;&nbsp;•&nbsp;&nbsp;&nbsp;</>
              : currentStation.name
            }
          </p>
        </div>
        <div className="text-xs text-muted-foreground flex items-center gap-1 min-w-0 h-4 overflow-hidden whitespace-nowrap">
          {isCasting && (
            <>
              <Cast className="w-3 h-3 shrink-0 text-primary" />
              <span className="text-primary font-medium truncate">{castDeviceName || 'Cast'}</span>
              <span className="shrink-0">•</span>
            </>
          )}
          {song ? (
            <span key={song.display} data-testid="mini-player-song" className="flex flex-1 items-center gap-1 min-w-0 text-foreground/80">
              <Music2 className="w-3 h-3 shrink-0 text-primary" />
              <SongTitleMarquee text={song.display} />
            </span>
          ) : (
            currentStation.tags.length > 0 ? (
              <span data-testid="mini-player-tags" className="flex flex-1 min-w-0 items-center">
                <SongTitleMarquee text={currentStation.tags.slice(0, 2).join(' • ')} />
              </span>
            ) : ''
          )}
        </div>
      </div>
      {/* On TV the bar only opens the full-screen player, which holds every control */}
      {!tv && (
        <>
        <button
          onClick={e => { e.stopPropagation(); toggleFavorite(currentStation); }}
          className="w-9 h-9 rounded-full flex items-center justify-center text-muted-foreground hover:text-primary transition-colors flex-shrink-0"
        >
          <Heart className={`w-4 h-4 ${fav ? "fill-[hsl(280,80%,60%)] text-[hsl(280,80%,60%)]" : ""}`} />
        </button>
        {isPremium && (
          <button
            onClick={e => { e.stopPropagation(); setShowEqualizer(true); }}
            className="player-image-button player-control-idle w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 active:scale-95"
            aria-label={t("equalizer.title")}
          >
            <img src={equalizerButtonAsset.url} alt="" className="player-button-image" />
          </button>
        )}
        <button
          onClick={e => { e.stopPropagation(); togglePlay(); }}
          aria-label={t(isPlaying ? "player.pause" : "player.play")}
          className={`player-image-button w-11 h-11 rounded-full flex items-center justify-center active:scale-95 flex-shrink-0 ${isPlaying ? "player-control-active" : ""}`}
        >
          <img src={isPlaying ? pauseButtonAsset.url : playButtonAsset.url} alt="" className="player-button-image" />
          {isBuffering && <Loader2 className="absolute w-5 h-5 animate-spin text-white" />}
        </button>
        </>
      )}

      <EqualizerModal open={showEqualizer} onClose={() => setShowEqualizer(false)} />
    </div>
  );
}
