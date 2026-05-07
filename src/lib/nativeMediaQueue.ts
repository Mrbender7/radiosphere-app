// v1.3.5: Module-level registry letting any provider expose the current "media queue"
// (Android-Auto-flagged favorites) to the PlayerContext. PlayerContext uses it to
// resolve Next/Previous commands coming from the native MediaSession (system shade
// media controls / lock screen / steering wheel) without creating a circular dep
// between FavoritesContext and PlayerContext.

import type { RadioStation } from "@/types/radio";

let queueProvider: () => RadioStation[] = () => [];

export function registerNativeMediaQueueProvider(fn: () => RadioStation[]) {
  queueProvider = fn;
}

export function getNativeMediaQueue(): RadioStation[] {
  try {
    return queueProvider() || [];
  } catch {
    return [];
  }
}
