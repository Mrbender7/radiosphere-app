import { useEffect, useState } from "react";
import { Sparkles, Timer, Star, FolderHeart, Palette, SlidersHorizontal, AlarmClock, History } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/contexts/LanguageContext";
import { usePremium } from "@/contexts/PremiumContext";
import { triggerInAppReview } from "@/plugins/InAppReviewPlugin";

// New key per announced feature so every Premium member sees the window once more.
const STORAGE_KEY = "radiosphere_premium_news_alarm_widget_seen";
const UPDATE_DATE = "15/12/2026";
export const OPEN_PREMIUM_NEWS_EVENT = "open-premium-news";
/** Asks Index to show the settings tab with the radio alarm card open */
export const OPEN_ALARM_SETTINGS_EVENT = "open-alarm-settings";


export function PremiumNewsModal() {
  const { t } = useTranslation();
  const { isPremium, isLoading } = usePremium();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (isLoading) return;
    if (!isPremium) return;
    let seen = false;
    try {
      seen = localStorage.getItem(STORAGE_KEY) === "true";
    } catch {}
    if (seen) return;
    const id = window.setTimeout(() => setOpen(true), 800);
    return () => window.clearTimeout(id);
  }, [isPremium, isLoading]);

  useEffect(() => {
    const handler = () => setOpen(true);
    window.addEventListener(OPEN_PREMIUM_NEWS_EVENT, handler);
    return () => window.removeEventListener(OPEN_PREMIUM_NEWS_EVENT, handler);
  }, []);



  const markSeen = () => {
    try { localStorage.setItem(STORAGE_KEY, "true"); } catch {}
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) markSeen();
    setOpen(next);
  };

  const handleClose = () => {
    markSeen();
    setOpen(false);
  };

  const handleSetAlarm = () => {
    handleClose();
    window.dispatchEvent(new Event(OPEN_ALARM_SETTINGS_EVENT));
  };

  const handleRate = async () => {
    // Use Google Play In-App Review (with fallback to Play Store deep link)
    await triggerInAppReview();
  };

  // Build recording message with bold {minutes}
  const recordingTemplate = t("premiumNews.recordingMessage");
  const minutesValue = t("premiumNews.minutesValue");
  const recordingParts = recordingTemplate.split("{minutes}");

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md bg-card border-border max-h-[85vh] overflow-y-auto p-4">
        <DialogHeader className="items-center text-center space-y-2">
          <div
            className="flex items-center justify-center w-14 h-14 rounded-full"
            style={{
              background: "linear-gradient(135deg, hsl(220,90%,60%), hsl(280,80%,60%))",
              boxShadow: "0 0 24px hsla(260,80%,60%,0.5)",
            }}
          >
            <Sparkles className="w-7 h-7 text-white" />
          </div>
          <DialogTitle className="text-xl font-semibold">
            {t("premiumNews.title")}
          </DialogTitle>
          <p className="text-[10px] text-muted-foreground -mt-1">📅 {UPDATE_DATE}</p>
          <DialogDescription className="sr-only">
            {t("premiumNews.title")}
          </DialogDescription>
        </DialogHeader>


        <div className="space-y-3 py-1">
          {/* Alarm home-screen widget — newest first */}
          <div className="rounded-lg border border-primary/40 bg-primary/10 p-3 space-y-2">
            <div className="flex items-start gap-3">
              <AlarmClock className="w-5 h-5 mt-0.5 shrink-0 text-primary" />
              <p className="text-sm leading-relaxed">{t("premiumNews.widgetMessage")}</p>
            </div>
            <Button size="sm" variant="secondary" onClick={handleSetAlarm} className="w-full gap-1.5">
              <AlarmClock className="w-4 h-4" />
              {t("premiumNews.alarmButton")}
            </Button>
          </div>

          {/* Radio alarm */}
          <div className="flex items-start gap-3 rounded-lg bg-accent/40 p-3">
            <AlarmClock className="w-5 h-5 mt-0.5 shrink-0 text-primary" />
            <p className="text-sm leading-relaxed">{t("premiumNews.alarmMessage")}</p>
          </div>

          {/* Song history */}
          <div className="flex items-start gap-3 rounded-lg border border-primary/40 bg-primary/10 p-3">
            <History className="w-5 h-5 mt-0.5 shrink-0 text-primary" />
            <p className="text-sm leading-relaxed">{t("premiumNews.historyMessage")}</p>
          </div>

          {/* Recording message */}
          <div className="flex items-start gap-3 rounded-lg bg-accent/40 p-3">
            <Timer className="w-5 h-5 mt-0.5 shrink-0 text-primary" />
            <p className="text-sm leading-relaxed">
              {recordingParts[0]}
              <span className="font-bold text-primary">{minutesValue}</span>
              {recordingParts[1] ?? ""}
            </p>
          </div>

          {/* Collections message (v1.4) */}
          <div className="flex items-start gap-3 rounded-lg bg-accent/40 p-3">
            <FolderHeart className="w-5 h-5 mt-0.5 shrink-0 text-primary" />
            <p className="text-sm leading-relaxed">
              {t("premiumNews.collectionsMessage")}
            </p>
          </div>

          {/* Premium theme (v1.5.3) */}
          <div className="flex items-start gap-3 rounded-lg bg-accent/40 p-3">
            <Palette className="w-5 h-5 mt-0.5 shrink-0 text-primary" />
            <p className="text-sm leading-relaxed">
              {t("premiumNews.themeMessage")}
            </p>
          </div>

          {/* Equalizer (v1.5.3) */}
          <div className="flex items-start gap-3 rounded-lg bg-accent/40 p-3">
            <SlidersHorizontal className="w-5 h-5 mt-0.5 shrink-0 text-primary" />
            <p className="text-sm leading-relaxed">
              {t("premiumNews.equalizerMessage")}
            </p>
          </div>

          {/* Rating section */}
          <div className="flex flex-col items-center gap-2 rounded-lg border border-border/50 p-3">
            <p className="text-sm text-center text-muted-foreground">
              {t("premiumNews.ratingMessage")}
            </p>
            <Button variant="secondary" size="sm" onClick={handleRate} className="gap-1.5">
              <Star className="w-4 h-4" />
              {t("premiumNews.ratingButton")}
            </Button>
          </div>
        </div>

        <Button
          onClick={handleClose}
          className="w-full text-white"
          style={{
            background: "linear-gradient(135deg, hsl(220,90%,60%), hsl(280,80%,60%))",
          }}
        >
          {t("premiumNews.closeButton")}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
