import { readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { stationPlaceholder, stationPlaceholderPublicUrl } from "@/lib/stationArtwork";

const webConsumers = [
  "src/components/SmartArtwork.tsx",
  "src/components/MiniPlayer.tsx",
  "src/components/FullScreenPlayer.tsx",
  "src/components/CassetteAnimation.tsx",
  "src/components/SongHistorySheet.tsx",
  "src/pages/Index.tsx",
];

describe("simplified station artwork", () => {
  it("uses the CDN-backed artwork in every Web fallback surface", () => {
    expect(stationPlaceholder).toBe("/__l5e/assets-v1/8243e0be-c3b0-4a09-9572-69c56c1ed3c8/station-placeholder.webp");
    for (const file of webConsumers) {
      const source = readFileSync(file, "utf8");
      expect(source).toContain('@/lib/stationArtwork');
      expect(source).not.toContain('@/assets/station-placeholder.webp"');
    }
  });

  it("gives Cast and desktop notifications a public HTTPS image, never the app icon", () => {
    expect(stationPlaceholderPublicUrl).toBe("https://radiosphere1.lovable.app/__l5e/assets-v1/8243e0be-c3b0-4a09-9572-69c56c1ed3c8/station-placeholder.webp");
    const cast = readFileSync("src/hooks/useCast.ts", "utf8");
    expect(cast.match(/stationPlaceholderPublicUrl/g)).toHaveLength(3);
    expect(cast).not.toContain("/favicon.png");
    const player = readFileSync("src/contexts/PlayerContext.tsx", "utf8");
    expect(player).toContain(": stationPlaceholderPublicUrl");
    expect(player).not.toContain("/android-chrome-512x512.png");
  });

  it("falls back on the receiver without looping if the fallback itself fails", () => {
    const receiver = readFileSync("public/cast-receiver.html", "utf8");
    expect(receiver).toContain(`const FALLBACK_ARTWORK_URL = '${stationPlaceholderPublicUrl}';`);
    expect(receiver).toContain("if (iconImg.src !== FALLBACK_ARTWORK_URL)");
    expect(receiver).toContain("iconImg.onerror = null");
    const referenceReceiver = readFileSync("docs/receiver.html", "utf8");
    expect(referenceReceiver).toContain(`const FALLBACK_ARTWORK_URL = '${stationPlaceholderPublicUrl}';`);
    expect(referenceReceiver).toContain("if (iconImg.src !== FALLBACK_ARTWORK_URL)");
    expect(referenceReceiver).toContain("iconImg.onerror = null");
  });

  it("ships an optimized real JPEG for Android Auto, notifications and the playback widget", () => {
    const image = readFileSync("android-auto/res/drawable/station_placeholder.jpg");
    expect(image[0]).toBe(0xff);
    expect(image[1]).toBe(0xd8);
    expect(statSync("android-auto/res/drawable/station_placeholder.jpg").size).toBeLessThan(100_000);
    const service = readFileSync("android-auto/RadioBrowserService.java", "utf8");
    expect(service.match(/R\.drawable\.station_placeholder|drawable\/station_placeholder/g)?.length).toBeGreaterThanOrEqual(6);
    expect(readFileSync("android-auto/RadioWidgetProvider.java", "utf8")).toContain("R.drawable.station_placeholder");
  });

  it("keeps a public Cast URL when the Android script bundles the local Web image", () => {
    const script = readFileSync("radiosphere_v1_8_3.ps1", "utf8");
    expect(script).toContain('"station-placeholder.webp"');
    expect(script).toContain('-Name publicUrl -Value $MediaUrl -Force');
    expect(script).toContain('$Pointer.url = "/player-animation/$MediaName"');
  });
});
