/**
 * Rule for the "station unavailable" toast shown when a stream is dead.
 * - Station in favorites: interactive toast (Remove button), 9 s.
 * - Station not in favorites: plain info toast, 5 s, no button.
 */
export const DEAD_STREAM_TOAST_FAVORITE_MS = 9000;
export const DEAD_STREAM_TOAST_DEFAULT_MS = 5000;

export interface DeadStreamToastPlan {
  showRemoveAction: boolean;
  duration: number;
  descriptionKey: "player.stationUnavailableFavDesc" | "player.stationUnavailableDesc";
}

export function planDeadStreamToast(isFavorite: boolean): DeadStreamToastPlan {
  return isFavorite
    ? { showRemoveAction: true, duration: DEAD_STREAM_TOAST_FAVORITE_MS, descriptionKey: "player.stationUnavailableFavDesc" }
    : { showRemoveAction: false, duration: DEAD_STREAM_TOAST_DEFAULT_MS, descriptionKey: "player.stationUnavailableDesc" };
}
