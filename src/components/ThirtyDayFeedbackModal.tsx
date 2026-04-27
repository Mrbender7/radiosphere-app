import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/contexts/LanguageContext";
import { triggerInAppReview } from "@/plugins/InAppReviewPlugin";
import shibaImg from "@/assets/shiba-thumbs-up.png";

const FIRST_LAUNCH_KEY = "radiosphere_first_launch_ts";
const SEEN_KEY = "radiosphere_30d_feedback_seen_v1";
const SNOOZE_KEY = "radiosphere_30d_feedback_snooze_until";
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000; // "Pas maintenant" → on ressaye 7 jours plus tard

export function ThirtyDayFeedbackModal() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  // Marque le premier lancement si pas déjà fait
  useEffect(() => {
    try {
      if (!localStorage.getItem(FIRST_LAUNCH_KEY)) {
        localStorage.setItem(FIRST_LAUNCH_KEY, String(Date.now()));
      }
    } catch {}
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        // PREVIEW DEBUG — force open. Remove this block before release.
        if (import.meta.env.DEV) {
          setOpen(true);
          return;
        }
        // Test triggers: ?feedback=1 in URL or localStorage flag
        const url = new URL(window.location.href);
        const force =
          url.searchParams.get("feedback") === "1" ||
          localStorage.getItem("radiosphere_feedback_force") === "1";
        if (force) {
          setOpen(true);
          return;
        }
        if (localStorage.getItem(SEEN_KEY) === "true") return;
        const snoozeUntil = Number(localStorage.getItem(SNOOZE_KEY) || "0");
        if (snoozeUntil && Date.now() < snoozeUntil) return;
        const firstTs = Number(localStorage.getItem(FIRST_LAUNCH_KEY) || "0");
        if (!firstTs) return;
        if (Date.now() - firstTs >= THIRTY_DAYS_MS) {
          setOpen(true);
        }
      } catch {}
    }, 1500);
    return () => window.clearTimeout(id);
  }, []);

  const handleSupport = async () => {
    try { localStorage.setItem(SEEN_KEY, "true"); } catch {}
    setOpen(false);
    await triggerInAppReview();
  };

  const handleSnooze = () => {
    try { localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_MS)); } catch {}
    setOpen(false);
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) handleSnooze();
    else setOpen(true);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md bg-card border-border overflow-hidden">
        <div className="flex flex-col items-center text-center space-y-4">
          {/* Shiba */}
          <div
            className="w-32 h-32 rounded-full flex items-center justify-center shrink-0"
            style={{
              background: "radial-gradient(circle at 50% 40%, hsl(35,90%,92%), hsl(35,70%,78%))",
              boxShadow: "0 10px 30px -10px hsl(25 80% 50% / 0.45)",
            }}
          >
            <img
              src={shibaImg}
              alt=""
              className="w-28 h-28 object-contain drop-shadow-md"
              draggable={false}
            />
          </div>

          <DialogTitle className="text-xl font-bold leading-tight">
            {t("feedback30d.title")}
          </DialogTitle>

          <DialogDescription className="text-sm text-muted-foreground leading-relaxed space-y-3">
            <span className="block">{t("feedback30d.body1")}</span>
            <span className="block">{t("feedback30d.body2")}</span>
          </DialogDescription>

          <div className="w-full pt-2 space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Button
                onClick={handleSupport}
                className="w-full bg-gradient-to-r from-amber-400 to-orange-500 text-black font-semibold hover:opacity-90"
              >
                ⭐ {t("feedback30d.supportButton")}
              </Button>
              <Button
                onClick={handleSnooze}
                variant="outline"
                className="w-full"
              >
                {t("feedback30d.laterButton")}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground text-center italic">
              {t("feedback30d.supportSubtitle")}
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
