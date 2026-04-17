import { Star, Share2 } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
import { useTranslation } from "@/contexts/LanguageContext";
import { toast } from "@/hooks/use-toast";

const PACKAGE_ID = "com.fhm.radiosphere";
const PLAY_STORE_WEB = `https://play.google.com/store/apps/details?id=${PACKAGE_ID}`;
const PLAY_STORE_MARKET = `market://details?id=${PACKAGE_ID}`;
const SHARE_URL = "https://radiosphere.be";

export function ShareRateButtons() {
  const { t } = useTranslation();

  const handleRate = () => {
    if (Capacitor.getPlatform() === "android") {
      // Try market:// deeplink first, fallback to web
      try {
        window.location.href = PLAY_STORE_MARKET;
        // Fallback after a short delay if market app didn't open
        setTimeout(() => {
          window.open(PLAY_STORE_WEB, "_blank", "noopener,noreferrer");
        }, 800);
      } catch {
        window.open(PLAY_STORE_WEB, "_blank", "noopener,noreferrer");
      }
    } else {
      window.open(PLAY_STORE_WEB, "_blank", "noopener,noreferrer");
    }
  };

  const handleShare = async () => {
    const shareText = t("settings.shareText");
    const shareTitle = "RadioSphere.be";

    if (Capacitor.isNativePlatform()) {
      try {
        await Share.share({
          title: shareTitle,
          text: shareText,
          url: SHARE_URL,
          dialogTitle: shareTitle,
        });
      } catch {
        // User cancelled or error — silent
      }
    } else if (typeof navigator !== "undefined" && (navigator as any).share) {
      try {
        await (navigator as any).share({ title: shareTitle, text: shareText, url: SHARE_URL });
      } catch {
        // cancelled
      }
    } else {
      try {
        await navigator.clipboard.writeText(`${shareText} ${SHARE_URL}`);
        toast({ title: `✅ ${t("settings.shareCopied")}` });
      } catch {
        window.open(SHARE_URL, "_blank", "noopener,noreferrer");
      }
    }
  };

  return (
    <div className="grid grid-cols-2 gap-2 mb-4">
      <button
        onClick={handleRate}
        className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-black text-xs font-semibold py-2.5 shadow-md hover:opacity-90 transition-opacity"
      >
        <Star className="w-3.5 h-3.5 fill-current" />
        {t("settings.rateApp")}
      </button>
      <button
        onClick={handleShare}
        className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[hsl(220,90%,56%)] to-[hsl(280,80%,56%)] text-white text-xs font-semibold py-2.5 shadow-md hover:opacity-90 transition-opacity"
      >
        <Share2 className="w-3.5 h-3.5" />
        {t("settings.shareApp")}
      </button>
    </div>
  );
}
