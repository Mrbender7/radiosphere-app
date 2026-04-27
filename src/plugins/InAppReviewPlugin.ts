import { registerPlugin, Capacitor } from "@capacitor/core";

export interface InAppReviewPluginInterface {
  /**
   * Launch the Google Play In-App Review flow.
   * Note: Google may not show the dialog every time (quota throttling).
   * The Promise resolves once the flow finishes (or is silently skipped),
   * so the caller cannot tell whether the user actually rated.
   */
  requestReview(): Promise<{ shown: boolean }>;
}

const InAppReviewPlugin = registerPlugin<InAppReviewPluginInterface>("InAppReviewPlugin");

const PACKAGE_ID = "com.fhm.radiosphere";
const PLAY_STORE_WEB = `https://play.google.com/store/apps/details?id=${PACKAGE_ID}`;
const PLAY_STORE_MARKET = `market://details?id=${PACKAGE_ID}`;

/**
 * Tries to open the Google Play In-App Review flow.
 * Falls back to the Play Store deep link / web URL if the native plugin
 * is not available (web preview, plugin not yet installed, etc.).
 */
export async function triggerInAppReview(): Promise<void> {
  if (Capacitor.getPlatform() === "android") {
    try {
      await InAppReviewPlugin.requestReview();
      return;
    } catch (err) {
      console.warn("[InAppReview] Native flow unavailable, falling back to Play Store:", err);
      // Fallback to the Play Store deep link
      try {
        window.location.href = PLAY_STORE_MARKET;
        setTimeout(() => {
          window.open(PLAY_STORE_WEB, "_blank", "noopener,noreferrer");
        }, 800);
        return;
      } catch {
        window.open(PLAY_STORE_WEB, "_blank", "noopener,noreferrer");
        return;
      }
    }
  }
  // Web / desktop fallback
  window.open(PLAY_STORE_WEB, "_blank", "noopener,noreferrer");
}

export default InAppReviewPlugin;
