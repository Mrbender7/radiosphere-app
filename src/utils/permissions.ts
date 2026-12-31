import { Capacitor } from "@capacitor/core";
import { toast } from "@/hooks/use-toast";

/**
 * Re-requests app permissions (notifications only).
 * Storage permission is NOT needed — recordings use Cache + Share sheet.
 * Location is handled by Cast plugin natively.
 * Skipped on web/preview where native app permissions do not apply.
 */
export async function requestAllPermissions(options?: { notify?: boolean }) {
  if (!Capacitor.isNativePlatform()) {
    return;
  }

  const showToast = options?.notify ?? false;
  let granted = 0;
  let total = 0;

  // Notifications
  try {
    total++;
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    const result = await LocalNotifications.requestPermissions();
    if (result.display === "granted") granted++;
  } catch {
    console.log("[Permissions] Notification permission request failed");
  }

  // Storage permission removed — Cache + Share flow doesn't need it
  if (!showToast) return;

  try {
    toast({
      title: `${granted}/${total}`,
      description: granted === total
        ? "✅ All permissions granted"
        : "⚠️ Some permissions were denied. You can enable them in your device settings.",
    });
  } catch {}
}
