import { useSyncExternalStore } from "react";
import { isTv, subscribeTv } from "@/lib/tvMode";

/** True on Google TV / Android TV. Every TV-only behaviour reads this, never the screen size. */
export function useTvMode(): boolean {
  return useSyncExternalStore(subscribeTv, isTv, () => false);
}
