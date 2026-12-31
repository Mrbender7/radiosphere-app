import { beforeEach, describe, expect, it } from "vitest";
import translations, { LANGUAGE_OPTIONS } from "@/i18n/translations";
import {
  FALLBACK_STATION_COUNT,
  STATION_COUNT_TTL_MS,
  formatStationCount,
  readCachedStationCount,
  writeCachedStationCount,
} from "@/lib/stationCount";

describe("live station count", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("formats exact counts per locale and falls back to 80,000+ when unknown", () => {
    expect(formatStationCount(84253, "en")).toBe("84,253");
    expect(formatStationCount(84253, "fr").replace(/\s/g, " ")).toBe("84 253");
    expect(formatStationCount(null, "en")).toBe(`${FALLBACK_STATION_COUNT.toLocaleString("en")}+`);
  });

  it("keeps cached values fresh for 7 days and marks older entries stale", () => {
    const t0 = 1_700_000_000_000;
    writeCachedStationCount(84253, t0);
    expect(readCachedStationCount(t0 + STATION_COUNT_TTL_MS - 1000)).toEqual({
      count: 84253,
      fresh: true,
    });
    expect(readCachedStationCount(t0 + STATION_COUNT_TTL_MS + 1000)).toEqual({
      count: 84253,
      fresh: false,
    });
  });

  it("injects {count} in both welcome.stations and settings.radioSourceDesc for all 16 languages", () => {
    for (const { value: lang } of LANGUAGE_OPTIONS) {
      expect(translations[lang]["welcome.stations"]).toContain("{count}");
      expect(translations[lang]["settings.radioSourceDesc"]).toContain("{count}");
    }
  });
});