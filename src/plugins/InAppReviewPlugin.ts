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
  requestReview(): Promise<{ launched: boolean; error?: string }>;
  /** Open the Google Play Store listing with a native Android Intent. */
  openStoreListing(): Promise<{ opened: boolean; url: string }>;
}

const InAppReviewPlugin = registerPlugin<InAppReviewPluginInterface>("InAppReviewPlugin");

const PACKAGE_ID = "com.fhm.radiosphere";
const PLAY_STORE_WEB = `https://play.google.com/store/apps/details?id=${PACKAGE_ID}`;
const PLAY_STORE_WEB = `https://play.google.com/store/apps/details?id=${PACKAGE_ID}`;

/**
 * Open the Play Store page using a native Android Intent first.
 * This avoids Capacitor Browser trying to display market:// itself, which causes
 * the error window seen in the APK.
 */
export async function openPlayStoreRating(): Promise<void> {
  if (Capacitor.getPlatform() === "android") {
    try {
      await InAppReviewPlugin.openStoreListing();
      return;
    } catch (err) {
      console.warn("[InAppReview] Native Play Store intent failed:", err);
    }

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
  // Manual "rate the app" buttons must always produce a visible result.
  // Google's in-app review sheet can be throttled and resolve silently even
  // from an internal-testing install, so use the Play Store listing directly.
  await openPlayStoreRating();
}

export default InAppReviewPlugin;
