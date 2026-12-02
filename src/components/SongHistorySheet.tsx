import { useMemo, useState } from "react";
import { Copy, History, Play, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { useNowPlaying } from "@/contexts/NowPlayingContext";
import { usePlayer } from "@/contexts/PlayerContext";
import { useTranslation } from "@/contexts/LanguageContext";
import { useTheme } from "@/contexts/ThemeContext";
import { spotifySearchUrl, youtubeSearchUrl, SongHistoryEntry } from "@/lib/songHistory";
import { cn } from "@/lib/utils";
import stationPlaceholder from "@/assets/station-placeholder.webp";

interface SongHistorySheetProps {
  open: boolean;
  onClose: () => void;
}

async function openExternal(url: string) {
  try {
    const { Browser } = await import("@capacitor/browser");
    await Browser.open({ url });
  } catch {
    window.open(url, "_blank", "noopener");
  }
}

export function SongHistorySheet({ open, onClose }: SongHistorySheetProps) {
  const { history, clearHistory } = useNowPlaying();
  const { play } = usePlayer();
  const { t, language } = useTranslation();
  const { premiumTheme } = useTheme();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const groups = useMemo(() => {
    const dayFormat = new Intl.DateTimeFormat(language, { weekday: "long", day: "numeric", month: "long" });
    const result: { day: string; entries: SongHistoryEntry[] }[] = [];
    for (const entry of history) {
      const day = dayFormat.format(new Date(entry.at));
      const last = result[result.length - 1];
      if (last && last.day === day) last.entries.push(entry);
      else result.push({ day, entries: [entry] });
    }
    return result;
  }, [history, language]);

  const timeFormat = useMemo(
    () => new Intl.DateTimeFormat(language, { hour: "2-digit", minute: "2-digit" }),
    [language],
  );

  if (!open) return null;

  const handleCopy = async (entry: SongHistoryEntry) => {
    try {
      await navigator.clipboard.writeText(entry.display);
      toast.success(t("history.copied"));
    } catch {
      toast.error(t("player.unexpectedError"));
    }
  };

  const handlePlayStation = (entry: SongHistoryEntry) => {
    play(entry.station);
    onClose();
  };

  const actionClass =
    "flex-1 min-w-0 flex flex-col items-center justify-start gap-1 rounded-lg bg-background/60 px-1 py-2 text-[11px] font-medium text-foreground active:scale-95 transition-transform";

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center" onClick={onClose} aria-modal="true" role="dialog" aria-label={t("history.title")}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div
        className={cn(
          "relative w-full max-w-md mx-4 max-h-[80vh] flex flex-col rounded-t-3xl pt-4 pb-[max(env(safe-area-inset-bottom,16px),1.5rem)] animate-in slide-in-from-bottom duration-300",
          "bg-card border-t border-border shadow-2xl",
          premiumTheme && "premium-glass border-white/10",
        )}
        onClick={e => e.stopPropagation()}
      >
        <div className="w-12 h-1.5 rounded-full bg-muted mx-auto mb-4 shrink-0" />

        <div className="flex items-center justify-between px-5 mb-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <History className="w-5 h-5 text-primary shrink-0" />
            <h2 className="text-lg font-heading font-semibold truncate">{t("history.title")}</h2>
          </div>
          <button
            onClick={onClose}
            aria-label={t("common.close")}
            className="w-8 h-8 rounded-full bg-accent flex items-center justify-center text-muted-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5">
          {history.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground leading-relaxed">{t("history.empty")}</p>
          ) : (
            groups.map(group => (
              <section key={group.day} className="mb-3">
                <h3 className="sticky top-0 z-10 bg-card/95 backdrop-blur py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground first-letter:uppercase">
                  {group.day}
                </h3>
                <ul>
                  {group.entries.map(entry => {
                    const expanded = expandedId === entry.id;
                    return (
                      <li key={entry.id} className="border-b border-border/50 last:border-b-0">
                        <button
                          type="button"
                          onClick={() => setExpandedId(expanded ? null : entry.id)}
                          aria-expanded={expanded}
                          className="w-full flex items-center gap-3 py-2.5 text-start"
                        >
                          <img
                            src={entry.station.logo ? entry.station.logo.replace("http://", "https://") : stationPlaceholder}
                            alt=""
                            loading="lazy"
                            className="w-9 h-9 rounded-md object-cover bg-accent shrink-0"
                            onError={e => { (e.target as HTMLImageElement).src = stationPlaceholder; }}
                          />
                          <span className="flex-1 min-w-0">
                            <span className="block text-sm font-medium text-foreground truncate">{entry.title}</span>
                            <span className="block text-xs text-muted-foreground truncate">
                              {[entry.artist, entry.station.name].filter(Boolean).join(" \u2022 ")}
                            </span>
                          </span>
                          <span className="text-[11px] tabular-nums text-muted-foreground shrink-0">
                            {timeFormat.format(new Date(entry.at))}
                          </span>
                        </button>
                        {expanded && (
                          <div className="flex gap-2 pb-3 animate-in fade-in duration-200">
                            <button type="button" className={`tv:hidden ${actionClass}`} onClick={() => handleCopy(entry)}>
                              <Copy className="w-4 h-4 text-primary" />
                              <span className="truncate max-w-full">{t("history.copy")}</span>
                            </button>
                            <button type="button" className={`tv:hidden ${actionClass}`} onClick={() => openExternal(youtubeSearchUrl(entry))}>
                              <Search className="w-4 h-4 text-primary" />
                              <span className="truncate max-w-full">YouTube</span>
                            </button>
                            <button type="button" className={`tv:hidden ${actionClass}`} onClick={() => openExternal(spotifySearchUrl(entry))}>
                              <Search className="w-4 h-4 text-primary" />
                              <span className="truncate max-w-full">Spotify</span>
                            </button>
                            <button type="button" className={actionClass} onClick={() => handlePlayStation(entry)}>
                              <Play className="w-4 h-4 text-primary" />
                              <span className="max-w-full text-center leading-tight line-clamp-2 break-words">{t("history.playStation")}</span>
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))
          )}
        </div>

        {history.length > 0 && (
          <div className="px-5 pt-3 shrink-0">
            {confirmClear ? (
              <div className="flex items-center gap-2">
                <p className="flex-1 text-xs text-muted-foreground">{t("history.clearConfirm")}</p>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded-lg bg-accent px-3 py-2 text-xs font-medium text-foreground"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="button"
                  onClick={() => { clearHistory(); setConfirmClear(false); setExpandedId(null); }}
                  className="rounded-lg bg-destructive px-3 py-2 text-xs font-medium text-destructive-foreground"
                >
                  {t("history.clear")}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="w-full flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium text-muted-foreground"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t("history.clear")}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
