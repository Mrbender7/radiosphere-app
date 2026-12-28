import { useState, useRef, useEffect } from "react";
import { usePlayer } from "@/contexts/PlayerContext";
import { useFavoritesContext } from "@/contexts/FavoritesContext";
import { useTranslation } from "@/contexts/LanguageContext";
import { usePremium } from "@/contexts/PremiumContext";
// Premium context no longer needed here - TBM accessible to all
import { useStreamBuffer } from "@/contexts/StreamBufferContext";
import { Play, Pause, ChevronDown, Volume2, Heart, Loader2, Share2, Cast, Radio, Download, SlidersHorizontal, Music2, History, Lock } from "lucide-react";
import { useNowPlaying } from "@/contexts/NowPlayingContext";
import { usePodcastMatch } from "@/hooks/usePodcastMatch";
import { PodcastSphereButton } from "@/components/PodcastSphereLink";
import { SongTitleMarquee } from "@/components/SongTitleMarquee";
import { PremiumPaywallModal } from "@/components/PremiumPaywallModal";
import { CastButton } from "@/components/CastButton";
import { ShibaPlayerAnimation } from "@/components/ShibaPlayerAnimation";
import { TimebackMachine } from "@/components/TimebackMachine";
import { EqualizerModal } from "@/components/EqualizerModal";
import { Slider } from "@/components/ui/slider";
import { toast } from "sonner";
import { stationPlaceholder } from "@/lib/stationArtwork";
import tbmLogo from "@/assets/tbm-logo.webp";

const MARQUEE_SPEED = 40;

export function FullScreenPlayer({ onTagClick, onOpenHistory }: { onTagClick?: (tag: string) => void; onOpenHistory?: () => void }) {
  const { currentStation, isPlaying, isBuffering, togglePlay, volume, setVolume, isFullScreen, closeFullScreen, isCasting, castDeviceName } = usePlayer();
  const { isFavorite, toggleFavorite } = useFavoritesContext();
  const { t } = useTranslation();
  const { isPremium } = usePremium();
  const { song } = useNowPlaying();
  const podcast = usePodcastMatch(currentStation);
  const [showHistoryPaywall, setShowHistoryPaywall] = useState(false);
  
  const { isRecording, isLive, bufferAvailable, recordingAvailable } = useStreamBuffer();

  const [showTimeback, setShowTimeback] = useState(false);
  const [skipPlayerEntryAnim, setSkipPlayerEntryAnim] = useState(false);
  const [showEqualizer, setShowEqualizer] = useState(false);
  const [showSaveSheet, setShowSaveSheet] = useState(false);
  const [lastRecording, setLastRecording] = useState<{ blob: Blob; fileName: string } | null>(null);

  // Marquee
  const textContainerRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const [needsMarquee, setNeedsMarquee] = useState(false);
  const [marqueeDuration, setMarqueeDuration] = useState(10);

  useEffect(() => {
    if (!isFullScreen) return;

    const container = textContainerRef.current;
    if (!container) return;

    let rafId = 0;

    const check = () => {
      if (measureRef.current) {
        const textWidth = measureRef.current.scrollWidth;
        const containerWidth = container.clientWidth;
        const overflow = textWidth > containerWidth;
        setNeedsMarquee(overflow);
        if (overflow) {
          setMarqueeDuration(textWidth / MARQUEE_SPEED);
        }
      }
    };

    const scheduleCheck = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(check);
    };

    const observer = new ResizeObserver(scheduleCheck);
    observer.observe(container);
    scheduleCheck();

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [currentStation?.name, isFullScreen, isPlaying]);

  if (!isFullScreen || !currentStation) return null;

  const fav = isFavorite(currentStation.id);

  const handleShare = async () => {
    const text = currentStation.homepage
      ? `${t("player.nowPlaying")}: ${currentStation.name} — ${currentStation.homepage}`
      : `${t("player.nowPlaying")}: ${currentStation.name}`;
    const shareData = {
      title: currentStation.name,
      text,
      ...(currentStation.homepage ? { url: currentStation.homepage } : {}),
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(text);
        toast.success("Lien copié !");
      }
    } catch {
      try {
        await navigator.clipboard.writeText(text);
        toast.success("Lien copié !");
      } catch { /* silent */ }
    }
  };

  const handleOpenWebsite = async () => {
    if (!currentStation.homepage) return;
    try {
      const { Browser } = await import("@capacitor/browser");
      await Browser.open({ url: currentStation.homepage });
    } catch {
      window.open(currentStation.homepage, "_blank");
    }
  };

  const handleRecordingResult = (result: { blob: Blob; fileName: string }) => {
    setLastRecording(result);
    setShowSaveSheet(true);
  };

  const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        resolve(result.split(",")[1]);
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });

  const handleExportRecording = async () => {
    if (!lastRecording) return;
    try {
      const { Share } = await import("@capacitor/share");
      const { Filesystem, Directory } = await import("@capacitor/filesystem");
      const base64 = await blobToBase64(lastRecording.blob);
      const saved = await Filesystem.writeFile({
        path: `RadioSphere/${lastRecording.fileName}`,
        data: base64,
        directory: Directory.Documents,
        recursive: true,
      });
      console.log("[Export] Saved URI:", saved.uri);
      try {
        await Share.share({
          title: t("player.recordingShareTitle"),
          text: t("player.recordingShareText"),
          url: saved.uri,
          dialogTitle: t("player.recordingShareDialog"),
        });
      } catch (shareErr) {
        console.warn("[Export] Share dismissed/failed:", shareErr);
      }
      toast.success(t("player.fileSaved"));
      setShowSaveSheet(false);
      setLastRecording(null);
    } catch (e) {
      console.error("[Export] failed, falling back to web download:", e);
      try {
        const url = URL.createObjectURL(lastRecording.blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = lastRecording.fileName;
        a.click();
        URL.revokeObjectURL(url);
        toast.success(t("player.fileSaved"));
        setShowSaveSheet(false);
        setLastRecording(null);
      } catch {
        toast.error(t("player.unexpectedError"));
      }
    }
  };

  return (
    <>
    <div
      data-tv-player
      aria-hidden={showTimeback}
      className={`fixed inset-0 z-50 bg-black flex flex-col overflow-y-auto ${skipPlayerEntryAnim ? "" : "animate-in slide-in-from-bottom duration-300"} ${showTimeback ? "hidden" : ""}`}
    >
      {/* Header */}
      <div data-tv-player-header className="relative flex items-start justify-between px-4 pb-2" style={{ paddingTop: "max(env(safe-area-inset-top, 24px), 1.5rem)" }}>
        <button
          onClick={closeFullScreen}
          aria-label={t("player.nowPlaying")}
          className="w-9 h-9 -ml-1 rounded-full bg-gradient-to-r from-[hsl(220,90%,60%)] to-[hsl(280,80%,60%)] flex items-center justify-center text-white shadow-md shadow-primary/30 hover:opacity-90 transition-opacity"
        >
          <ChevronDown className="w-5 h-5" />
        </button>
        <span className="absolute left-1/2 -translate-x-1/2 text-xs font-medium uppercase tracking-wider text-muted-foreground" style={{ top: "max(env(safe-area-inset-top, 24px), 1.5rem)", lineHeight: "2.25rem" }}>
          {t("player.nowPlaying")}
        </span>
        <div className="flex flex-col items-end gap-1.5 -mr-2">
          <div className="flex items-center gap-1 tv:hidden">
            <CastButton />
            <button
              onClick={handleShare}
              aria-label="Share"
              className="w-9 h-9 rounded-full bg-gradient-to-r from-[hsl(220,90%,60%)] to-[hsl(280,80%,60%)] flex items-center justify-center text-white shadow-md shadow-primary/30 hover:opacity-90 transition-opacity"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-1">
            {podcast && <PodcastSphereButton match={podcast} />}
            {currentStation.homepage && (
              <button
                onClick={handleOpenWebsite}
                className="tv:hidden w-9 h-9 rounded-full bg-gradient-to-r from-[hsl(220,90%,60%)] to-[hsl(280,80%,60%)] flex items-center justify-center text-[10px] font-extrabold text-white shadow-md shadow-primary/30 hover:opacity-90 transition-opacity"
              >
                www
              </button>
            )}
            <button
              onClick={() => (isPremium ? onOpenHistory?.() : setShowHistoryPaywall(true))}
              aria-label={t("history.title")}
              className="relative w-9 h-9 rounded-full bg-gradient-to-r from-[hsl(220,90%,60%)] to-[hsl(280,80%,60%)] flex items-center justify-center text-white shadow-md shadow-primary/30 hover:opacity-90 transition-opacity"
            >
              <History className="w-4 h-4" />
              {!isPremium && (
                <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-background flex items-center justify-center">
                  <Lock className="w-2.5 h-2.5 text-amber-400" />
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Artwork */}
      <div data-tv-player-art className="flex items-center justify-center px-14 pt-2">
        <div className="relative w-full max-w-[200px]">
          <div
            className="aspect-square rounded-2xl bg-accent shadow-2xl flex items-center justify-center overflow-hidden w-full"
            style={{ boxShadow: '0 20px 60px -10px hsla(250, 80%, 50%, 0.5), 0 10px 30px -5px hsla(220, 90%, 60%, 0.3)' }}
          >
            {currentStation.logo ? (
              <img src={currentStation.logo.replace('http://', 'https://')} alt={currentStation.name} className="w-full h-full object-cover" onError={e => { (e.target as HTMLImageElement).src = stationPlaceholder; }} />
            ) : (
              <img src={stationPlaceholder} alt={currentStation.name} className="w-full h-full object-cover" />
            )}
          </div>
          <button
            onClick={() => toggleFavorite(currentStation)}
            aria-label="Favorite"
            className="absolute bottom-2 right-2 p-2 rounded-full bg-background/70 backdrop-blur-sm hover:bg-background/90 transition-colors"
          >
            <Heart className={`w-6 h-6 ${fav ? "fill-[hsl(280,80%,60%)] text-[hsl(280,80%,60%)]" : "text-muted-foreground"}`} />
          </button>
        </div>
      </div>

      {/* Cast indicator */}
      {isCasting && castDeviceName && (
        <div className="flex items-center justify-center gap-2 py-2">
          <Cast className="w-4 h-4 text-primary" />
          <span className="text-sm text-primary font-medium">{castDeviceName}</span>
        </div>
      )}

      {/* LIVE badge — centered */}
      <div data-tv-player-live className="flex items-center justify-center py-1">
        <div className={`flex items-center gap-1.5 px-4 py-1 rounded-full text-xs font-bold uppercase tracking-wider transition-all ${
          isPlaying
            ? "text-green-400 live-pulse"
            : "text-red-400"
        }`}
        style={{
          boxShadow: isPlaying
            ? '0 0 12px hsla(142, 71%, 45%, 0.4), 0 0 24px hsla(142, 71%, 45%, 0.2)'
            : '0 0 12px hsla(0, 71%, 45%, 0.4), 0 0 24px hsla(0, 71%, 45%, 0.2)'
        }}
        >
          <Radio className="w-3.5 h-3.5" />
          {t("player.live")}
        </div>
      </div>

      {/* Info & Controls */}
      <div data-tv-player-info className="px-6 pb-[calc(max(env(safe-area-inset-bottom,16px),1rem)+6rem)] space-y-3">
        {/* Station name — full width centered */}
        <div className="flex items-center gap-2 w-full min-w-0">
          <span ref={measureRef} className="text-3xl sm:text-4xl font-heading font-bold whitespace-nowrap absolute invisible pointer-events-none">{currentStation.name}</span>
          <div ref={textContainerRef} className="overflow-hidden flex-1 min-w-0">
            <p
              className={`text-3xl sm:text-4xl font-heading font-bold bg-gradient-to-r from-[hsl(220,90%,60%)] to-[hsl(280,80%,60%)] bg-clip-text text-transparent whitespace-nowrap ${needsMarquee ? "w-fit animate-marquee" : "text-center"}`}
              style={needsMarquee ? { animationDuration: `${marqueeDuration}s` } : undefined}
            >
              {needsMarquee
                ? <>{currentStation.name}&nbsp;&nbsp;&nbsp;•&nbsp;&nbsp;&nbsp;{currentStation.name}&nbsp;&nbsp;&nbsp;•&nbsp;&nbsp;&nbsp;</>
                : currentStation.name
              }
            </p>
          </div>
        </div>

        {/* Song sent by the station — one quiet line, only when known */}
        {song && (
          <p
            key={song.display}
            data-testid="full-player-song"
            className="flex items-center justify-center gap-1.5 w-full min-w-0 h-5 text-sm text-foreground/85"
          >
            <Music2 className="w-3.5 h-3.5 shrink-0 text-primary" />
            <SongTitleMarquee text={song.display} centered />
          </p>
        )}

        {/* Tags — full width centered; kept on one line when a song is shown */}
        {currentStation.tags.length > 0 && (
          <div className={`flex gap-2 justify-center w-full ${song ? "flex-nowrap overflow-hidden" : "flex-wrap"}`}>
            {currentStation.tags.slice(0, song ? 3 : 4).map((tag, i) => (
              <button
                key={i}
                onClick={() => {
                  if (onTagClick) {
                    closeFullScreen();
                    onTagClick(tag);
                  }
                }}
                className="px-3 py-1 rounded-full bg-accent text-xs text-foreground font-medium hover:bg-primary/20 active:bg-primary/30 transition-colors whitespace-nowrap min-w-0 truncate"
              >
                {tag}
              </button>
            ))}
          </div>
        )}

        {/* Shiba (centered full width) with volume slider absolutely on the right */}
        <div data-tv-player-shiba className="relative w-full">
          <ShibaPlayerAnimation suspended={showTimeback} />

          {/* Vertical volume slider — vertically centered on Shiba, on the right */}
          <div className="tv:hidden absolute right-0 top-1/2 -translate-y-1/2 flex flex-col items-center gap-2" style={{ height: '160px' }}>
            <Volume2 className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            <Slider
              value={[volume * 100]}
              onValueChange={([v]) => setVolume(v / 100)}
              max={100}
              step={1}
              orientation="vertical"
              className="h-full [&_[role=slider]]:bg-gradient-to-b [&_[role=slider]]:from-[hsl(220,90%,60%)] [&_[role=slider]]:to-[hsl(280,80%,60%)] [&_[role=slider]]:border-0 [&_.absolute]:bg-gradient-to-b [&_.absolute]:from-[hsl(220,90%,60%)] [&_.absolute]:to-[hsl(280,80%,60%)]"
            />
          </div>
        </div>

        {/* Controls: EQ + TBM + Play/Pause centered on the page */}
        <div className="flex items-center justify-center gap-8 w-full">
          {isPremium && (
            <button
              onClick={() => setShowEqualizer(true)}
              className="w-12 h-12 rounded-full bg-accent flex items-center justify-center text-foreground active:scale-95 transition-all border border-white/10"
              aria-label={t("equalizer.title")}
            >
              <SlidersHorizontal className="w-5 h-5" />
            </button>
          )}

          <div className="relative">
            <button
              onClick={() => { setSkipPlayerEntryAnim(true); setShowTimeback(true); }}
              className={`w-[4.5rem] h-[4.5rem] rounded-full flex items-center justify-center transition-all active:scale-95 overflow-hidden ${
                bufferAvailable
                  ? "animate-tbm-glow"
                  : "animate-tbm-glow-idle"
              }`}
              style={{
                background: 'hsl(0,0%,2%)',
                border: '2px solid hsla(0,0%,10%,0.5)',
                boxShadow: bufferAvailable
                  ? undefined
                  : '0 0 6px hsla(0,0%,45%,0.1), 0 0 14px hsla(0,0%,40%,0.06), 0 2px 8px rgba(0,0,0,0.5)',
              }}
            >
              <img src={tbmLogo} alt="Timeback Machine" className="w-full h-full object-cover rounded-full scale-125" />
            </button>
          </div>

          <button
            onClick={togglePlay}
            data-tv-autofocus
            className={`w-16 h-16 rounded-full bg-gradient-to-b from-primary to-primary/80 border-t border-white/20 flex items-center justify-center text-primary-foreground active:shadow-sm active:translate-y-0.5 transition-all ${isPlaying ? "animate-play-breathe" : "shadow-lg shadow-primary/50"}`}
          >
            {isBuffering ? <Loader2 className="w-7 h-7 animate-spin" /> : isPlaying ? <Pause className="w-7 h-7" /> : <Play className="w-7 h-7 ml-1" />}
          </button>
        </div>

      </div>
    </div>

      {/* Timeback Machine overlay */}
      {showTimeback && (
        <TimebackMachine
          onClose={() => setShowTimeback(false)}
          onRecordingResult={handleRecordingResult}
        />
      )}

      {/* Equalizer modal */}
      <EqualizerModal open={showEqualizer} onClose={() => setShowEqualizer(false)} />
      <PremiumPaywallModal open={showHistoryPaywall} onOpenChange={setShowHistoryPaywall} />

      {/* Export Sheet */}
      {showSaveSheet && lastRecording && (
        <div className="fixed inset-0 z-[60] bg-black/60 flex items-start justify-center" style={{ paddingTop: "max(env(safe-area-inset-top, 24px), 2rem)" }} onClick={() => { setShowSaveSheet(false); setLastRecording(null); }}>
          <div className="w-full max-w-md mx-4 bg-card rounded-2xl p-6 space-y-4 animate-in slide-in-from-top" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-foreground text-center">{t("player.recordingStopped")}</h3>
            <p className="text-sm text-muted-foreground text-center">{lastRecording.fileName}</p>
            <div className="flex flex-col gap-3">
              <button
                onClick={handleExportRecording}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[hsl(220,90%,60%)] to-[hsl(280,80%,60%)] text-white font-semibold flex items-center justify-center gap-2"
              >
                <Download className="w-5 h-5" />
                {t("player.saveRecording")}
              </button>
              <button
                onClick={() => { setShowSaveSheet(false); setLastRecording(null); }}
                data-tv-close
                className="w-full py-3 text-muted-foreground text-sm"
              >
                {t("common.cancel")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
