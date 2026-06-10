import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/contexts/LanguageContext";
import { triggerInAppReview } from "@/plugins/InAppReviewPlugin";
import { usePlayer } from "@/contexts/PlayerContext";
import hiroImg from "@/assets/shiba-ok.png";

const LISTEN_MS_KEY = "radiosphere_total_listen_ms_v1";
const SEEN_KEY = "radiosphere_5h_feedback_seen_v1";
const SNOOZE_KEY = "radiosphere_5h_feedback_snooze_until";
const THIRTY_DAY_SEEN_KEY = "radiosphere_30d_feedback_seen_v1";
const FIVE_HOURS_MS = 5 * 60 * 60 * 1000;
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

export function FiveHourFeedbackModal() {
  const { t } = useTranslation();
  const { isPlaying } = usePlayer();
  const [open, setOpen] = useState(false);
  const tickRef = useRef<number | null>(null);
  const lastTickRef = useRef<number>(Date.now());

  // Accumulate listening time while playing
  useEffect(() => {
    if (!isPlaying) {
      if (tickRef.current) {
        window.clearInterval(tickRef.current);
        tickRef.current = null;
      }
      return;
    }
    lastTickRef.current = Date.now();
    tickRef.current = window.setInterval(() => {
      try {
        const now = Date.now();
        const delta = now - lastTickRef.current;
        lastTickRef.current = now;
        if (delta <= 0 || delta > 60_000) return; // ignore long gaps (sleep/lock)
        const current = Number(localStorage.getItem(LISTEN_MS_KEY) || "0");
        const next = current + delta;
        localStorage.setItem(LISTEN_MS_KEY, String(next));
        maybeOpen(next);
      } catch {}
    }, 10_000);
    return () => {
      if (tickRef.current) {
        window.clearInterval(tickRef.current);
        tickRef.current = null;
      }
    };
  }, [isPlaying]);

  const maybeOpen = (totalMs: number) => {
    try {
      if (localStorage.getItem(SEEN_KEY) === "true") return;
      // Avoid double-prompt with the 30d modal
      if (localStorage.getItem(THIRTY_DAY_SEEN_KEY) === "true") return;
      const snoozeUntil = Number(localStorage.getItem(SNOOZE_KEY) || "0");
      if (snoozeUntil && Date.now() < snoozeUntil) return;
      if (totalMs >= FIVE_HOURS_MS) setOpen(true);
    } catch {}
  };

  // On mount: handle force trigger + check if threshold already met previously
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        const url = new URL(window.location.href);
        const force =
          url.searchParams.get("feedback5h") === "1" ||
          localStorage.getItem("radiosphere_feedback5h_force") === "1";
        if (force) {
          setOpen(true);
          return;
        }
        const total = Number(localStorage.getItem(LISTEN_MS_KEY) || "0");
        maybeOpen(total);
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
          <div
            className="w-32 h-32 rounded-full flex items-center justify-center shrink-0"
            style={{
              background: "linear-gradient(135deg, hsl(220,90%,60%), hsl(280,80%,60%))",
              boxShadow: "0 0 24px hsla(260,80%,60%,0.5)",
            }}
          >
            <img
              src={hiroImg}
              alt=""
              className="w-28 h-28 object-contain drop-shadow-md"
              draggable={false}
            />
          </div>

          <DialogTitle className="text-xl font-bold leading-tight">
            {t("feedback5h.title")}
          </DialogTitle>

          <DialogDescription className="text-sm text-muted-foreground leading-relaxed space-y-3">
            <span className="block">{t("feedback5h.body1")}</span>
            <span className="block">{t("feedback5h.body2")}</span>
          </DialogDescription>

          <div className="flex flex-col gap-2 w-full pt-2">
            <Button
              onClick={handleSupport}
              className="w-full text-white font-semibold hover:opacity-90 whitespace-normal break-words leading-tight"
              style={{ background: "linear-gradient(135deg, hsl(220,90%,60%), hsl(280,80%,60%))" }}
            >
              ⭐ {t("feedback5h.supportButton")}
            </Button>
            <Button
              onClick={handleSnooze}
              variant="outline"
              className="w-full whitespace-normal break-words leading-tight"
            >
              {t("feedback5h.laterButton")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
