/**
 * Single switch for everything TV-specific (layout, remote navigation, hidden features).
 * The answer comes from Android itself, never from the screen size.
 */
const CACHE_KEY = "radiosphere_device_tv";
const TV_CLASS = "tv";

let tv = false;
const listeners = new Set<() => void>();

function apply(value: boolean) {
  tv = value;
  try {
    document.documentElement.classList.toggle(TV_CLASS, value);
  } catch {}
  listeners.forEach(listener => listener());
}

function isNativeAndroid(): boolean {
  try {
    const cap = (window as any).Capacitor;
    return !!cap?.isNativePlatform?.() && cap?.getPlatform?.() === "android";
  } catch {
    return false;
  }
}

/** Preview only: `?tv=1` simulates a television so the layout can be checked in a browser. */
export function previewTvOverride(search: string, native: boolean): boolean | null {
  if (native) return null;
  const value = new URLSearchParams(search).get("tv");
  if (value === "1") return true;
  if (value === "0") return false;
  return null;
}

export function isTv(): boolean {
  return tv;
}

export function subscribeTv(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Resolves once the device type is known. The first launch on Android asks the native side
 * (capped so a silent bridge can never hold the app back); later launches reuse the stored answer.
 */
export async function initTvMode(timeoutMs = 400): Promise<boolean> {
  const native = isNativeAndroid();
  const override = previewTvOverride(window.location.search, native);
  if (override !== null) {
    apply(override);
    return override;
  }
  if (!native) {
    apply(false);
    return false;
  }
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached === "1" || cached === "0") {
      apply(cached === "1");
      return tv;
    }
  } catch {}
  try {
    const { RadioAutoPlugin } = await import("@/plugins/RadioAutoPlugin");
    const result = await Promise.race([
      RadioAutoPlugin.getDeviceInfo(),
      new Promise<null>(resolve => setTimeout(() => resolve(null), timeoutMs)),
    ]);
    if (result) {
      apply(!!result.isTv);
      try {
        localStorage.setItem(CACHE_KEY, result.isTv ? "1" : "0");
      } catch {}
    }
  } catch {
    apply(false);
  }
  return tv;
}

/** Playback keeps the screen awake on phones and computers, never on a television (OLED burn-in). */
export function shouldKeepScreenOn(onTv: boolean): boolean {
  return !onTv;
}
