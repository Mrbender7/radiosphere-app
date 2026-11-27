import { AlarmClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/contexts/LanguageContext";
import { useAlarm } from "@/contexts/AlarmContext";

/** Shown over every screen while the radio alarm is ringing */
export function AlarmRingingBanner() {
  const { t } = useTranslation();
  const { isRinging, isFallback, config, stopRinging, snooze, continueListening } = useAlarm();
  if (!isRinging) return null;

  return (
    <div
      role="alertdialog"
      aria-label={t("alarm.title")}
      className="fixed inset-x-0 top-0 z-[70] px-3 animate-in fade-in slide-in-from-top-2 duration-300"
      style={{ paddingTop: "calc(env(safe-area-inset-top, 24px) + 0.5rem)" }}
    >
      <div
        className="mx-auto max-w-md rounded-2xl p-4 text-white shadow-2xl"
        style={{
          background: "linear-gradient(135deg, hsl(220,90%,60%), hsl(280,80%,60%))",
          boxShadow: "0 0 32px hsla(260,80%,60%,0.55)",
        }}
      >
        <div className="flex items-center gap-3 mb-3">
          <AlarmClock className="w-7 h-7 shrink-0 animate-pulse" />
          <div className="min-w-0">
            <p className="text-sm font-heading font-bold">{t("alarm.title")}</p>
            <p className="text-xs opacity-90 truncate">
              {isFallback ? t("alarm.fallbackRinging") : config.station?.name}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={stopRinging} className="bg-white text-black hover:bg-white/90 font-semibold">
            {t("alarm.stop")}
          </Button>
          <Button onClick={snooze} variant="secondary" className="bg-white/20 text-white hover:bg-white/30 border-0 font-semibold">
            {t("alarm.snooze")} · {config.snoozeMinutes} min
          </Button>
        </div>
        {!isFallback && (
          <Button onClick={continueListening} variant="ghost" className="w-full mt-2 text-white hover:bg-white/15 hover:text-white text-xs">
            {t("alarm.continue")}
          </Button>
        )}
      </div>
    </div>
  );
}
