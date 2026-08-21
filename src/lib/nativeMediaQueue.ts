// v1.3.5: Module-level registry letting any provider expose the current "media queue"
// (Android-Auto-flagged favorites) to the PlayerContext. PlayerContext uses it to
// resolve Next/Previous commands coming from the native MediaSession (system shade
// media controls / lock screen / steering wheel) without creating a circular dep
// between FavoritesContext and PlayerContext.

import type { RadioStation } from "@/types/radio";
import { filterStationList } from "@/services/contentFilter";

let queueProvider: () => RadioStation[] = () => [];

export function registerNativeMediaQueueProvider(fn: () => RadioStation[]) {
  queueProvider = fn;
}

export function getNativeMediaQueue(): RadioStation[] {
  try {
    // Re-filter defensively: an old stored favorite must never reach the
    // native Android Auto bridge after a blocklist update.
    return filterStationList(queueProvider() || []);
  } catch {
    return [];
  }
}
