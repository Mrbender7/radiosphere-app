import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  buildPodcastSphereLink,
  buildSearchUrl,
  cleanStationName,
  getCachedMatch,
  isFresh,
  isRelevant,
  isSearchable,
  pickMatch,
  setCachedMatch,
  PODCAST_SPHERE_STORE_URL,
} from "@/lib/podcastDiscovery";

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse("2026-12-10T09:00:00Z");
const match = { id: 123, title: "France Inter - Le 7/9", author: "France Inter", artwork: "", feedUrl: "https://example.org/feed.xml?a=1&b=2" };

describe("replay / podcast search for a station", () => {
  beforeEach(() => localStorage.clear());

  it("removes the technical clutter from the station name before searching", () => {
    expect(cleanStationName("NRJ 100.3 FM (128k MP3) - Live")).toBe("nrj");
    expect(cleanStationName("France Inter DAB+ HD Stream")).toBe("france inter");
    expect(cleanStationName("RTBF La Première [AAC+ 64 kbps]")).toBe("rtbf la premiere");
  });

  it("does not search for names that are too short or too generic", () => {
    expect(isSearchable(cleanStationName("Radio 1 FM"))).toBe(false);
    expect(isSearchable(cleanStationName("The Hits Channel"))).toBe(false);
    expect(isSearchable(cleanStationName("FM 4"))).toBe(false);
    expect(isSearchable(cleanStationName("NRJ"))).toBe(true);
    expect(isSearchable(cleanStationName("France Inter"))).toBe(true);
  });

  it("only accepts a podcast that carries the radio's name in its title or author", () => {
    expect(isRelevant("france inter", { title: "Le 7/9", author: "France Inter" })).toBe(true);
    expect(isRelevant("france inter", { title: "Voyage en France", author: "Jean Dupont" })).toBe(false);
    expect(isRelevant("nrj", { title: "Manu dans le 6/10", author: "NRJ France" })).toBe(true);
    expect(isRelevant("nostalgie", { title: "Ma nostalgie des années 80", author: "Quelqu'un" })).toBe(false);
    expect(isRelevant("nostalgie", { title: "Nostalgie - Le réveil", author: "Quelqu'un" })).toBe(true);
  });

  it("ignores a podcast whose last episode is more than 120 days old", () => {
    expect(isFresh(new Date(NOW - 119 * DAY).toISOString(), NOW)).toBe(true);
    expect(isFresh(new Date(NOW - 121 * DAY).toISOString(), NOW)).toBe(false);
    expect(isFresh(undefined, NOW)).toBe(false);
  });

  it("picks the first living, relevant result that has a feed", () => {
    const fresh = new Date(NOW - 2 * DAY).toISOString();
    const old = new Date(NOW - 300 * DAY).toISOString();
    const results = [
      { collectionId: 1, collectionName: "Cuisine de France", artistName: "Chef", feedUrl: "https://a/1", releaseDate: fresh },
      { collectionId: 2, collectionName: "Archives", artistName: "France Inter", feedUrl: "https://a/2", releaseDate: old },
      { collectionId: 3, collectionName: "Sans flux", artistName: "France Inter", releaseDate: fresh },
      { collectionId: 4, collectionName: "Le 7/9", artistName: "France Inter", feedUrl: "https://a/4", releaseDate: fresh },
    ];
    expect(pickMatch("france inter", results, NOW)?.id).toBe(4);
    expect(pickMatch("france inter", results.slice(0, 3), NOW)).toBeNull();
  });

  it("keeps an answer 7 days per station, including 'nothing found'", () => {
    expect(getCachedMatch("s1", NOW)).toBeUndefined();
    setCachedMatch("s1", match, NOW);
    setCachedMatch("s2", null, NOW);
    expect(getCachedMatch("s1", NOW + 6 * DAY)?.id).toBe(123);
    expect(getCachedMatch("s2", NOW + 6 * DAY)).toBeNull();
    expect(getCachedMatch("s1", NOW + 8 * DAY)).toBeUndefined();
    expect(getCachedMatch("s2", NOW + 8 * DAY)).toBeUndefined();
  });

  it("searches podcasts in the station's country store", () => {
    const url = buildSearchUrl("france inter", "FR");
    expect(url).toContain("media=podcast");
    expect(url).toContain("term=france%20inter");
    expect(url).toContain("country=fr");
    expect(buildSearchUrl("nrj", "")).not.toContain("country=");
  });

  it("links to the podcast in Podcast Sphere and falls back to its Google Play page", () => {
    expect(buildPodcastSphereLink(match)).toBe(
      "podcastsphere://podcast?id=123&feed=https%3A%2F%2Fexample.org%2Ffeed.xml%3Fa%3D1%26b%3D2",
    );
    expect(PODCAST_SPHERE_STORE_URL).toBe("https://play.google.com/store/apps/details?id=com.fhm.podcastsphere");
    const java = readFileSync("android-auto/RadioAutoPlugin.java", "utf8");
    const method = java.slice(java.indexOf("public void openPodcastSphere"), java.indexOf("public void syncRecents"));
    expect(method).toContain('url.startsWith("podcastsphere://")');
    expect(method).toContain('open.setPackage(pkg)');
    expect(method).toContain("https://play.google.com/store/apps/details?id=");
  });
});
