import type { RadioStation } from "@/types/radio";

export interface NativeAlarmSnapshot {
  enabled: boolean;
  hour: number;
  minute: number;
  days: string;
  stationId: string;
  name: string;
  streamUrl: string;
  logo: string;
}

export interface AlarmCoreConfig {
  enabled: boolean;
  hour: number;
  minute: number;
  days: number[];
  station: RadioStation | null;
}

/** Returns the current object when Android and the page already agree. */
export function reconcileNativeAlarm<T extends AlarmCoreConfig>(
  current: T,
  state: NativeAlarmSnapshot,
): T {
  const days = state.days ? state.days.split(",").map(Number)
    .filter(day => Number.isInteger(day) && day >= 0 && day <= 6) : [];
  const station: RadioStation | null = state.streamUrl && state.name ? {
    id: state.stationId || state.streamUrl,
    name: state.name,
    streamUrl: state.streamUrl,
    logo: state.logo || "",
    country: "",
    countryCode: "",
    language: "",
    codec: "",
    bitrate: 0,
    votes: 0,
    homepage: "",
    tags: [],
  } : null;
  const hour = state.hour ?? current.hour;
  const minute = state.minute ?? current.minute;
  const unchanged = current.enabled === state.enabled
    && current.hour === hour && current.minute === minute
    && current.days.join(",") === days.join(",")
    && current.station?.id === station?.id
    && current.station?.streamUrl === station?.streamUrl
    && (current.station?.logo || "") === (station?.logo || "");
  return unchanged ? current : { ...current, enabled: state.enabled, hour, minute, days, station };
}
