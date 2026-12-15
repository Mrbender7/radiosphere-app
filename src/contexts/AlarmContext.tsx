import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, ReactNode } from "react";
import { usePlayer } from "@/contexts/PlayerContext";
import { usePremium } from "@/contexts/PremiumContext";
import { useTranslation } from "@/contexts/LanguageContext";
import { AlarmPlugin, isNativeAlarmAvailable } from "@/plugins/AlarmPlugin";
import { nextAlarmTime, fadeVolume } from "@/lib/alarmSchedule";
import { isStationSafe } from "@/services/contentFilter";
import { reconcileNativeAlarm } from "@/lib/alarmNativeSync";
import type { RadioStation } from "@/types/radio";

const STORAGE_KEY = "radiosphere_alarm_v1";

export type AlarmFadeMinutes = 0 | 1 | 3;
export type AlarmSnoozeMinutes = 5 | 9;

export interface AlarmConfig {
  enabled: boolean;
  hour: number;
  minute: number;
  /** JS weekdays (0 = Sunday); empty = ring once */
  days: number[];
  station: RadioStation | null;
  fadeMinutes: AlarmFadeMinutes;
  snoozeMinutes: AlarmSnoozeMinutes;
}

export type AlarmEnableResult = "ok" | "premium" | "noStation" | "permission";

const DEFAULT_CONFIG: AlarmConfig = {
  enabled: false,
  hour: 7,
  minute: 0,
  days: [],
  station: null,
  fadeMinutes: 1,
  snoozeMinutes: 9,
};

function widgetDayLabels(language: string): string {
  let formatter: Intl.DateTimeFormat;
  try { formatter = new Intl.DateTimeFormat(language, { weekday: "short" }); }
  catch { formatter = new Intl.DateTimeFormat("en", { weekday: "short" }); }
  // 7 January 2024 is a Sunday; return Monday … Sunday for the native widget.
  return [1, 2, 3, 4, 5, 6, 0]
    .map(day => formatter.format(new Date(2024, 0, 7 + day)).replace(/\.$/, ""))
    .join(",");
}

function loadConfig(): AlarmConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_CONFIG;
  }
}

interface AlarmContextType {
  config: AlarmConfig;
  /** Changes settings; re-arms the alarm when it is enabled */
  updateConfig: (patch: Partial<Omit<AlarmConfig, "enabled">>) => void;
  enable: (station?: RadioStation | null) => Promise<AlarmEnableResult>;
  disable: () => void;
  /** Next ring, null when the alarm is off */
  nextTime: Date | null;
  isRinging: boolean;
  /** The phone ringtone replaced the radio (Android only) */
  isFallback: boolean;
  stopRinging: () => void;
  snooze: () => void;
  continueListening: () => void;
  /** Android refused exact alarms: the user must allow "Alarms & reminders" */
  needsPermission: boolean;
  openPermissionSettings: () => void;
  /** True on Android (rings with the app closed); false = rings only while the app is open */
  isNative: boolean;
}

const AlarmContext = createContext<AlarmContextType | null>(null);

export function useAlarm() {
  const ctx = useContext(AlarmContext);
  if (!ctx) throw new Error("useAlarm must be inside AlarmProvider");
  return ctx;
}

export function AlarmProvider({ children }: { children: ReactNode }) {
  const { play, togglePlay, setVolume, isPlaying, volume } = usePlayer();
  const { isPremium, isLoading } = usePremium();
  const { t, language } = useTranslation();
  const isNative = useMemo(() => isNativeAlarmAvailable(), []);

  const [config, setConfig] = useState<AlarmConfig>(loadConfig);
  const [isRinging, setIsRinging] = useState(false);
  const [isFallback, setIsFallback] = useState(false);
  const [needsPermission, setNeedsPermission] = useState(false);
  const [, setTick] = useState(0);

  const configRef = useRef(config);
  configRef.current = config;
  const playerRef = useRef({ play, togglePlay, setVolume, isPlaying, volume });
  playerRef.current = { play, togglePlay, setVolume, isPlaying, volume };
  const tRef = useRef(t);
  tRef.current = t;

  const persist = useCallback((next: AlarmConfig) => {
    configRef.current = next;
    setConfig(next);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch {}
  }, []);

  // ── Native (Android) ────────────────────────────────────────────
  const nativeOptions = useCallback((cfg: AlarmConfig) => {
    const tr = tRef.current;
    return {
      hour: cfg.hour,
      minute: cfg.minute,
      days: cfg.days.join(","),
      stationId: cfg.station?.id || "",
      name: cfg.station?.name || "",
      streamUrl: cfg.station?.streamUrl || "",
      logo: cfg.station?.logo || "",
      fadeSeconds: cfg.fadeMinutes * 60,
      snoozeMinutes: cfg.snoozeMinutes,
      labelTitle: tr("alarm.title"),
      labelStop: tr("alarm.stop"),
      labelSnooze: tr("alarm.snooze"),
      labelFallback: tr("alarm.fallbackRinging"),
    };
  }, []);

  const scheduleNative = useCallback(async (cfg: AlarmConfig): Promise<boolean> => {
    if (!cfg.station) return false;
    try {
      const res = await AlarmPlugin.schedule(nativeOptions(cfg));
      setNeedsPermission(!res.scheduled);
      return res.scheduled;
    } catch (e) {
      console.warn("[Alarm] schedule failed", e);
      return false;
    }
  }, [nativeOptions]);

  const saveNativeSettings = useCallback(async (cfg: AlarmConfig) => {
    if (!cfg.station) return;
    try { await AlarmPlugin.saveSettings(nativeOptions(cfg)); } catch {}
  }, [nativeOptions]);

  const refreshNativeState = useCallback(async () => {
    if (!isNative) return;
    try {
      const state = await AlarmPlugin.getState();
      setIsRinging(state.ringing);
      setIsFallback(state.ringing && state.fallback);
      setNeedsPermission(!state.canScheduleExact);
      const cfg = configRef.current;
      // The widget and a one-shot alarm can change Android while this page was away.
      const next = reconcileNativeAlarm(cfg, state);
      if (next !== cfg) persist(next);
    } catch {}
  }, [isNative, persist]);

  useEffect(() => {
    if (!isNative) return;
    refreshNativeState();
    const onVisible = () => { if (document.visibilityState === "visible") refreshNativeState(); };
    document.addEventListener("visibilitychange", onVisible);
    let handle: { remove: () => void } | undefined;
    AlarmPlugin.addListener("alarmRinging", (data) => {
      setIsRinging(data.ringing);
      setIsFallback(data.ringing && data.fallback);
      // Never two sounds at once: the alarm takes over from the in-app player.
      if (data.ringing && playerRef.current.isPlaying) playerRef.current.togglePlay();
      refreshNativeState();
    }).then(h => { handle = h; }).catch(() => {});
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      handle?.remove();
    };
  }, [isNative, refreshNativeState]);

  // Notification labels follow the app language.
  useEffect(() => {
    if (isNative && configRef.current.enabled) scheduleNative(configRef.current);
  }, [language, isNative, scheduleNative]);

  // The home-screen widget uses the same language and the real Premium state.
  useEffect(() => {
    if (!isNative || isLoading) return;
    AlarmPlugin.syncWidget({
      premium: isPremium,
      labelTitle: t("alarm.title"),
      labelOn: t("alarm.on"),
      labelOff: t("alarm.off"),
      labelOnce: t("alarm.once"),
      labelEveryDay: t("alarm.everyDay"),
      labelDays: widgetDayLabels(language),
    }).catch(() => {});
  }, [isNative, isLoading, isPremium, language, t]);

  // ── Fallback when the platform has no native alarm (Windows, Linux, web) ──
  const webTargetRef = useRef<number | null>(null);
  const fadeTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fadeTargetRef = useRef<number | null>(null);

  const stopFade = useCallback(() => {
    if (fadeTimerRef.current) { clearInterval(fadeTimerRef.current); fadeTimerRef.current = null; }
    if (fadeTargetRef.current !== null) {
      playerRef.current.setVolume(fadeTargetRef.current);
      fadeTargetRef.current = null;
    }
  }, []);

  const ringWeb = useCallback(() => {
    const cfg = configRef.current;
    if (!cfg.station) return;
    setIsFallback(false);
    setIsRinging(true);
    const fadeSeconds = cfg.fadeMinutes * 60;
    if (fadeSeconds > 0) {
      const target = playerRef.current.volume > 0.05 ? playerRef.current.volume : 1;
      fadeTargetRef.current = target;
      const startedAt = Date.now();
      playerRef.current.setVolume(fadeVolume(0, fadeSeconds, target));
      fadeTimerRef.current = setInterval(() => {
        const elapsed = (Date.now() - startedAt) / 1000;
        playerRef.current.setVolume(fadeVolume(elapsed, fadeSeconds, target));
        if (elapsed >= fadeSeconds) {
          fadeTargetRef.current = null;
          if (fadeTimerRef.current) { clearInterval(fadeTimerRef.current); fadeTimerRef.current = null; }
        }
      }, 1000);
    }
    playerRef.current.play(cfg.station);
  }, []);

  const armWeb = useCallback((cfg: AlarmConfig) => {
    webTargetRef.current = cfg.enabled ? nextAlarmTime(cfg, new Date()).getTime() : null;
  }, []);

  useEffect(() => {
    if (isNative) return;
    armWeb(configRef.current);
    const id = setInterval(() => {
      const target = webTargetRef.current;
      if (target === null || Date.now() < target) return;
      const cfg = configRef.current;
      if (cfg.days.length === 0) {
        webTargetRef.current = null;
        persist({ ...cfg, enabled: false });
      } else {
        webTargetRef.current = nextAlarmTime(cfg, new Date()).getTime();
      }
      ringWeb();
    }, 2000);
    return () => { clearInterval(id); };
  }, [isNative, armWeb, ringWeb, persist]);

  useEffect(() => () => {
    if (fadeTimerRef.current) clearInterval(fadeTimerRef.current);
  }, []);

  // Display refresh (next ring label) once a minute.
  useEffect(() => {
    const id = setInterval(() => setTick(n => n + 1), 60_000);
    return () => clearInterval(id);
  }, []);

  // ── Public actions ──────────────────────────────────────────────
  const disable = useCallback(() => {
    persist({ ...configRef.current, enabled: false });
    if (isNative) AlarmPlugin.cancel().catch(() => {});
    else webTargetRef.current = null;
  }, [isNative, persist]);

  const enable = useCallback(async (station?: RadioStation | null): Promise<AlarmEnableResult> => {
    if (!isPremium) return "premium";
    const chosen = station ?? configRef.current.station;
    if (!chosen || !isStationSafe(chosen)) return "noStation";
    const next: AlarmConfig = { ...configRef.current, station: chosen, enabled: true };
    if (isNative) {
      const ok = await scheduleNative(next);
      if (!ok) {
        persist({ ...next, enabled: false });
        return "permission";
      }
    } else {
      armWeb(next);
    }
    persist(next);
    return "ok";
  }, [isPremium, isNative, scheduleNative, armWeb, persist]);

  const updateConfig = useCallback((patch: Partial<Omit<AlarmConfig, "enabled">>) => {
    const next = { ...configRef.current, ...patch };
    persist(next);
    if (!next.enabled) {
      // Keep the home-screen widget's future settings current without arming the alarm.
      if (isNative) void saveNativeSettings(next);
      return;
    }
    if (isNative) scheduleNative(next);
    else armWeb(next);
  }, [isNative, scheduleNative, saveNativeSettings, armWeb, persist]);

  // Premium lost: the alarm must not keep ringing.
  useEffect(() => {
    if (isLoading || isPremium) return;
    if (configRef.current.enabled) disable();
  }, [isPremium, isLoading, disable]);

  const stopRinging = useCallback(() => {
    setIsRinging(false);
    if (isNative) {
      AlarmPlugin.stopRinging().catch(() => {});
    } else {
      stopFade();
      if (playerRef.current.isPlaying) playerRef.current.togglePlay();
    }
  }, [isNative, stopFade]);

  const snooze = useCallback(() => {
    setIsRinging(false);
    if (isNative) {
      AlarmPlugin.snooze().catch(() => {});
    } else {
      stopFade();
      if (playerRef.current.isPlaying) playerRef.current.togglePlay();
      const snoozeAt = Date.now() + configRef.current.snoozeMinutes * 60_000;
      const regular = webTargetRef.current;
      webTargetRef.current = regular !== null && regular < snoozeAt ? regular : snoozeAt;
    }
  }, [isNative, stopFade]);

  const continueListening = useCallback(async () => {
    setIsRinging(false);
    if (isNative) {
      try { await AlarmPlugin.stopRinging(); } catch {}
      const station = configRef.current.station;
      if (station) playerRef.current.play(station);
    } else {
      stopFade();
    }
  }, [isNative, stopFade]);

  const openPermissionSettings = useCallback(() => {
    if (isNative) AlarmPlugin.openExactAlarmSettings().catch(() => {});
  }, [isNative]);

  const nextTime = config.enabled ? nextAlarmTime(config, new Date()) : null;

  return (
    <AlarmContext.Provider
      value={{
        config, updateConfig, enable, disable, nextTime,
        isRinging, isFallback, stopRinging, snooze, continueListening,
        needsPermission, openPermissionSettings, isNative,
      }}
    >
      {children}
    </AlarmContext.Provider>
  );
}
