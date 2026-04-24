import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Browser } from "@capacitor/browser";
import { Sparkles, Timer, Star, FolderHeart } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/contexts/LanguageContext";
import { usePremium } from "@/contexts/PremiumContext";

const STORAGE_KEY = "radiosphere_premium_news_v1_4_collections_seen";
const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.fhm.radiosphere";
const PLAY_STORE_MARKET_URL = "market://details?id=com.fhm.radiosphere";

const NEW_LANGUAGES = [
  { flag: "🇨🇳", label: "中文" },
  { flag: "🇳🇱", label: "Nederlands" },
  { flag: "🇹🇼", label: "國語" },
  { flag: "🇸🇦", label: "العربية" },
];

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

  const handleRate = async () => {
    if (Capacitor.getPlatform() === "android") {
      // market:// deeplink ouvre directement l'app Play Store sur la fiche (avec bouton Noter visible)
      try {
        window.location.href = PLAY_STORE_MARKET_URL;
        setTimeout(() => {
          window.open(PLAY_STORE_URL, "_blank", "noopener,noreferrer");
        }, 800);
      } catch {
        window.open(PLAY_STORE_URL, "_blank", "noopener,noreferrer");
      }
    } else {
      window.open(PLAY_STORE_URL, "_blank", "noopener,noreferrer");
    }
  };

  // Build recording message with bold {minutes}
  const recordingTemplate = t("premiumNews.recordingMessage");
  const minutesValue = t("premiumNews.minutesValue");
  const recordingParts = recordingTemplate.split("{minutes}");

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md bg-card border-border">
        <DialogHeader className="items-center text-center space-y-3">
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
          <DialogDescription className="sr-only">
            {t("premiumNews.title")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-2">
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

          {/* Languages section */}
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground text-center">
              {t("premiumNews.languagesTitle")}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {NEW_LANGUAGES.map((lang) => (
                <div
                  key={lang.label}
                  className="flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 text-sm"
                >
                  <span aria-hidden>{lang.flag}</span>
                  <span>{lang.label}</span>
                </div>
              ))}
            </div>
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
