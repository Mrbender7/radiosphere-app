import { registerPlugin } from "@capacitor/core";

/**
 * AlarmPlugin — Capacitor bridge to the native radio alarm (Android only).
 * Native side: android-auto/AlarmPlugin.java, AlarmReceiver.java,
 * AlarmService.java, AlarmBootReceiver.java.
 * Single registration here; every other module imports this instance.
 */
export interface AlarmScheduleOptions {
  hour: number;
  minute: number;
  /** CSV of JS weekdays (0 = Sunday … 6 = Saturday); empty = one-shot */
  days: string;
  stationId: string;
  name: string;
  streamUrl: string;
  logo: string;
  fadeSeconds: number;
  snoozeMinutes: number;
  labelTitle: string;
  labelStop: string;
  labelSnooze: string;
  labelFallback: string;
}

export interface AlarmWidgetSyncOptions {
  premium: boolean;
  labelTitle: string;
  labelOn: string;
  labelOff: string;
  labelOnce: string;
  labelEveryDay: string;
  /** Short labels in Monday-first order (Monday … Sunday). */
  labelDays: string;
}

export interface AlarmNativeState {
  /** An alarm is armed on the Android side */
  enabled: boolean;
  /** The alarm is ringing right now */
  ringing: boolean;
  /** The system ringtone replaced the radio */
  fallback: boolean;
  /** Epoch ms of the next ring, 0 when none */
  triggerAt: number;
  hour: number;
  minute: number;
  days: string;
  stationId: string;
  name: string;
  streamUrl: string;
  logo: string;
  canScheduleExact: boolean;
}

export interface AlarmPluginInterface {
  schedule(options: AlarmScheduleOptions): Promise<{ scheduled: boolean; triggerAt: number }>;
  /** Saves widget settings without enabling or scheduling the alarm. */
  saveSettings(options: AlarmScheduleOptions): Promise<void>;
  cancel(): Promise<void>;
  syncWidget(options: AlarmWidgetSyncOptions): Promise<void>;
  getState(): Promise<AlarmNativeState>;
  openExactAlarmSettings(): Promise<void>;
  stopRinging(): Promise<void>;
  snooze(): Promise<void>;
  addListener(
    event: "alarmRinging",
    callback: (data: { ringing: boolean; fallback: boolean }) => void,
  ): Promise<{ remove: () => void }>;
}

export const AlarmPlugin = registerPlugin<AlarmPluginInterface>("AlarmPlugin");

export function isNativeAlarmAvailable(): boolean {
  try {
    const cap = (window as any).Capacitor;
    return !!cap?.isNativePlatform?.() && cap?.getPlatform?.() === "android";
  } catch {
    return false;
  }
}
