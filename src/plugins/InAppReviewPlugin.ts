import { registerPlugin, Capacitor } from "@capacitor/core";
import { Browser } from "@capacitor/browser";

export interface InAppReviewPluginInterface {
  /**
   * Launch the Google Play In-App Review flow.
   * Note: Google may not show the dialog every time (quota throttling)
   * AND will silently do nothing if the APK is not installed via Google Play
   * (sideloaded APK, debug build, internal app sharing without proper signing).
   * The Promise resolves once the flow finishes (or is silently skipped),
   * so the caller cannot reliably tell whether the user actually saw anything.
   */
  requestReview(): Promise<{ shown: boolean }>;
}

const InAppReviewPlugin = registerPlugin<InAppReviewPluginInterface>("InAppReviewPlugin");

const PACKAGE_ID = "com.fhm.radiosphere";
const PLAY_STORE_WEB = `https://play.google.com/store/apps/details?id=${PACKAGE_ID}`;
const PLAY_STORE_MARKET = `market://details?id=${PACKAGE_ID}`;

/**
 * Open the Play Store page using the most reliable method for the platform.
 * - Native Android: try market:// via window.open (handled by Android intents),
 *   then fall back to opening the https URL via @capacitor/browser (Custom Tab).
 * - Web/desktop: open in a new tab.
 */
async function openPlayStoreFallback(): Promise<void> {
  if (Capacitor.getPlatform() === "android") {
    // Use Capacitor Browser plugin → opens a Chrome Custom Tab that
    // Android will route to the Play Store app automatically.
    try {
      await Browser.open({ url: PLAY_STORE_WEB });
      return;
    } catch (err) {
      console.warn("[InAppReview] Browser.open failed:", err);
    }
  }
  try {
    window.open(PLAY_STORE_WEB, "_blank", "noopener,noreferrer");
  } catch {
    window.location.href = PLAY_STORE_WEB;
  }
}

/**
 * Tries to open the Google Play In-App Review flow.
 *
 * Important: on a sideloaded / unsigned APK, the native API silently resolves
 * without displaying anything. To guarantee the user sees something, we ALSO
 * open the Play Store page as a fallback if the native flow finishes too fast
 * (which usually means nothing was actually shown).
 */
export async function triggerInAppReview(): Promise<void> {
  if (Capacitor.getPlatform() !== "android") {
    await openPlayStoreFallback();
    return;
  }

  const start = Date.now();
  try {
    await InAppReviewPlugin.requestReview();
    const elapsed = Date.now() - start;
    // If the native flow returned in < 800ms, Google almost certainly did
    // not display the rating sheet (quota or sideloaded build). Fall back
    // to the Play Store so the user can still rate the app.
    if (elapsed < 800) {
      console.info(`[InAppReview] Flow finished in ${elapsed}ms (likely silent), opening Play Store.`);
      await openPlayStoreFallback();
    }
  } catch (err) {
    console.warn("[InAppReview] Native flow unavailable, falling back to Play Store:", err);
    await openPlayStoreFallback();
  }
}

export default InAppReviewPlugin;
