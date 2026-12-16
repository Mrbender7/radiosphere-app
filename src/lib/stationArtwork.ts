import stationPlaceholderAsset from "@/assets/station-placeholder.webp.asset.json";

const asset = stationPlaceholderAsset as typeof stationPlaceholderAsset & {
  publicUrl?: string;
};

/** Local URL inside the app; the Android build rewrites it to bundled media. */
export const stationPlaceholder = asset.url;

/** Public HTTPS URL for devices that cannot read the app's local files (Cast). */
export const stationPlaceholderPublicUrl = new URL(
  asset.publicUrl ?? asset.url,
  "https://radiosphere1.lovable.app",
).href;
