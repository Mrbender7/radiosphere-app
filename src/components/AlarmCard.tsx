import { useMemo, useState } from "react";
import { AlarmClock, Crown, BellRing } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { useTranslation } from "@/contexts/LanguageContext";
import { usePremium } from "@/contexts/PremiumContext";
import { useFavoritesContext } from "@/contexts/FavoritesContext";
import { usePlayer } from "@/contexts/PlayerContext";
import { useAlarm, type AlarmFadeMinutes, type AlarmSnoozeMinutes } from "@/contexts/AlarmContext";
import { PremiumPaywallModal } from "@/components/PremiumPaywallModal";
import { formatAlarmTime, parseAlarmTime } from "@/lib/alarmSchedule";
import type { RadioStation } from "@/types/radio";

/** Monday-first display order, JS weekday numbers */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const FADE_OPTIONS: AlarmFadeMinutes[] = [0, 1, 3];
const SNOOZE_OPTIONS: AlarmSnoozeMinutes[] = [5, 9];

function useDayLabels(language: string): Record<number, string> {
  return useMemo(() => {
    const labels: Record<number, string> = {};
    let fmt: Intl.DateTimeFormat;
    try {
      fmt = new Intl.DateTimeFormat(language, { weekday: "short" });
    } catch {
      fmt = new Intl.DateTimeFormat("en", { weekday: "short" });
    }
    // 7 January 2024 is a Sunday
    for (let d = 0; d < 7; d++) labels[d] = fmt.format(new Date(2024, 0, 7 + d)).replace(/\.$/, "");
    return labels;
  }, [language]);
}

/** Compact state shown in the settings card header */
export function AlarmBadge() {
  const { t, language } = useTranslation();
  const { config } = useAlarm();
  const dayLabels = useDayLabels(language);
  if (!config.enabled) {
    return <span className="text-[10px] text-muted-foreground">{t("alarm.off")}</span>;
  }
  const days =
    config.days.length === 7
      ? t("alarm.everyDay")
      : WEEK_ORDER.filter(d => config.days.includes(d)).map(d => dayLabels[d]).join(" ");
  return (
    <span className="inline-flex items-center gap-1 bg-primary/20 text-primary rounded-full px-2.5 py-0.5 text-[10px] font-semibold">
      <BellRing className="w-3 h-3" />
      {days ? `${days} · ` : ""}
      <span className="font-mono">{formatAlarmTime(config.hour, config.minute)}</span>
    </span>
  );
}

export function AlarmCard() {
  const { t, language } = useTranslation();
  const { isPremium } = usePremium();
  const { favorites, recent } = useFavoritesContext();
  const { currentStation } = usePlayer();
  const { config, updateConfig, enable, disable, needsPermission, openPermissionSettings, isNative } = useAlarm();
  const [showPaywall, setShowPaywall] = useState(false);
  const dayLabels = useDayLabels(language);

  // Favorites first; the chosen station and the last one listened to stay selectable.
  const stations = useMemo(() => {
    const list: RadioStation[] = [...favorites];
    for (const extra of [config.station, currentStation, recent[0]]) {
      if (extra && !list.some(s => s.id === extra.id)) list.push(extra);
    }
    return list;
  }, [favorites, config.station, currentStation, recent]);

  const defaultStation = config.station ?? currentStation ?? recent[0] ?? favorites[0] ?? null;
  const selectedId = (config.station ?? defaultStation)?.id ?? "";

  const handleToggle = async (on: boolean) => {
    if (!on) { disable(); return; }
    const result = await enable(defaultStation);
    if (result === "ok") {
      toast({ title: "⏰ " + t("alarm.enabledToast").replace("{time}", formatAlarmTime(config.hour, config.minute)) });
    } else if (result === "noStation") {
      toast({ title: t("alarm.noStation"), variant: "destructive" });
    } else if (result === "permission") {
      toast({ title: t("alarm.permissionNeeded"), variant: "destructive" });
    } else if (result === "premium") {
      setShowPaywall(true);
    }
  };

  const toggleDay = (day: number) => {
    const days = config.days.includes(day) ? config.days.filter(d => d !== day) : [...config.days, day];
    updateConfig({ days });
  };

  const pill = (active: boolean) =>
    cn(
      "py-2 rounded-lg text-xs font-semibold transition-all",
      active ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground",
    );

  return (
    <div className="relative">
      <div className={cn("space-y-3", !isPremium && "pointer-events-none opacity-50")}>
        <p className="text-xs text-muted-foreground">{t("alarm.desc")}</p>

        <div className="flex items-center justify-between gap-3">
          <label htmlFor="alarm-enabled" className="text-sm font-medium text-foreground">
            {t("alarm.enable")}
          </label>
          <Switch id="alarm-enabled" checked={config.enabled} onCheckedChange={handleToggle} />
        </div>

        {isNative && needsPermission && (
          <div className="rounded-lg border border-amber-400/40 bg-amber-400/10 p-3 space-y-2">
            <p className="text-xs text-foreground leading-relaxed">{t("alarm.permissionNeeded")}</p>
            <Button size="sm" variant="secondary" className="w-full text-xs" onClick={openPermissionSettings}>
              {t("alarm.openSettings")}
            </Button>
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          <label htmlFor="alarm-time" className="text-xs text-muted-foreground">{t("alarm.time")}</label>
          <input
            id="alarm-time"
            type="time"
            value={formatAlarmTime(config.hour, config.minute)}
            onChange={(e) => {
              const parsed = parseAlarmTime(e.target.value);
              if (parsed) updateConfig(parsed);
            }}
            className="rounded-lg bg-secondary text-foreground text-lg font-mono font-semibold px-3 py-1.5 border border-border [color-scheme:dark]"
          />
        </div>

        <div>
          <p className="text-xs text-muted-foreground mb-1.5">{t("alarm.days")}</p>
          <div className="grid grid-cols-7 gap-1">
            {WEEK_ORDER.map(day => (
              <button
                key={day}
                type="button"
                aria-pressed={config.days.includes(day)}
                onClick={() => toggleDay(day)}
                className={cn(pill(config.days.includes(day)), "px-0 text-[11px] capitalize")}
              >
                {dayLabels[day]}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs text-muted-foreground mb-1.5">{t("alarm.station")}</p>
          {stations.length === 0 ? (
            <p className="text-xs text-amber-400">{t("alarm.noStation")}</p>
          ) : (
            <Select
              value={selectedId}
              onValueChange={(id) => {
                const station = stations.find(s => s.id === id);
                if (station) updateConfig({ station });
              }}
            >
              <SelectTrigger className="w-full bg-secondary border-border text-sm" aria-label={t("alarm.station")}>
                <SelectValue placeholder={t("alarm.station")} />
              </SelectTrigger>
              <SelectContent className="max-h-64">
                {stations.map(s => (
                  <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        <div>
          <p className="text-xs text-muted-foreground mb-1.5">{t("alarm.fade")}</p>
          <div className="grid grid-cols-3 gap-2">
            {FADE_OPTIONS.map(m => (
              <button
                key={m}
                type="button"
                aria-pressed={config.fadeMinutes === m}
                onClick={() => updateConfig({ fadeMinutes: m })}
                className={pill(config.fadeMinutes === m)}
              >
                {m === 0 ? t("alarm.fadeOff") : t("alarm.minutes").replace("{n}", String(m))}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs text-muted-foreground mb-1.5">{t("alarm.snoozeDuration")}</p>
          <div className="grid grid-cols-2 gap-2">
            {SNOOZE_OPTIONS.map(m => (
              <button
                key={m}
                type="button"
                aria-pressed={config.snoozeMinutes === m}
                onClick={() => updateConfig({ snoozeMinutes: m })}
                className={pill(config.snoozeMinutes === m)}
              >
                {t("alarm.minutes").replace("{n}", String(m))}
              </button>
            ))}
          </div>
        </div>

        <p className="text-[11px] text-muted-foreground leading-relaxed flex items-start gap-1.5">
          <AlarmClock className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          {isNative ? t("alarm.fallbackNote") : t("alarm.desktopNote")}
        </p>
      </div>

      {!isPremium && (
        <button
          type="button"
          onClick={() => setShowPaywall(true)}
          aria-label={`${t("alarm.title")} — Premium`}
          className="absolute inset-0 flex items-center justify-center z-20"
        >
          <span className="inline-flex items-center gap-1.5 text-sm font-black uppercase tracking-widest -rotate-12 border-4 border-amber-400 px-4 py-2 rounded-xl text-amber-400 bg-background/80 backdrop-blur-sm select-none shadow-lg shadow-amber-500/30">
            <Crown className="w-4 h-4" />
            Premium
          </span>
        </button>
      )}

      <PremiumPaywallModal open={showPaywall} onOpenChange={setShowPaywall} />
    </div>
  );
}
