import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  buildPodcastSphereLink,
  buildSearchUrl,
  cleanStationName,
  getCachedMatch,
  isAlive,
  matchStrength,
  searchNames,
  siteOf,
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

  it("trusts a podcast published by the radio itself, whatever its title", () => {
    expect(isRelevant("france inter", { title: "Le 7/9", author: "France Inter" })).toBe(true);
    expect(isRelevant("nrj", { title: "Manu dans le 6/10", author: "NRJ France" })).toBe(true);
    expect(isRelevant("nostalgie", { title: "La Story", author: "Nostalgie Belgique" })).toBe(true);
    expect(isRelevant("bbc radio 4", { title: "In Our Time", author: "BBC Radio 4" })).toBe(true);
    expect(isRelevant("france inter", { title: "Voyage en France", author: "Jean Dupont" })).toBe(false);
  });

  it("never trusts a one-word radio name found only in a title or inside a longer publisher name (Mint)", () => {
    const mint = cleanStationName("Mint");
    expect(isRelevant(mint, { title: "MP3 – mintCast", author: "mintCast" })).toBe(false);
    expect(isRelevant(mint, { title: "Why Not Mint Money", author: "Mint - HT Smartcast" })).toBe(false);
    expect(isRelevant(mint, { title: "Mint Podcast", author: "Mint - HT Smartcast" })).toBe(false);
    expect(isRelevant(mint, { title: "The Mint. Podcast", author: "Aminta Geisler" })).toBe(false);
    expect(isRelevant(mint, { title: "Making a Million", author: "MINT Aesthetics" })).toBe(false);
    expect(isRelevant("nostalgie", { title: "Nostalgie - Le réveil", author: "Quelqu'un" })).toBe(false);
  });

  it("accepts the radio's full name of two words or more inside a title", () => {
    expect(isRelevant("radio contact", { title: "Le Good Morning sur Radio Contact", author: "RTL Podcasts" })).toBe(true);
    expect(isRelevant("radio contact", { title: "Full Contact Radio", author: "Full Contact Radio" })).toBe(false);
    expect(isRelevant("radio contact", { title: "MUFON Contact Radio", author: "KGRA Digital Broadcasting" })).toBe(false);
    expect(isRelevant("classic 21", { title: "La Collection Classic 21", author: "RTBF" })).toBe(true);
    expect(isRelevant("classic 21", { title: "Journal du Rock", author: "RTBF" })).toBe(false);
    expect(isRelevant("jazz radio", { title: "Utah Jazz Radio", author: "The Zone Sports Network" })).toBe(false);
    expect(isRelevant("radio paradise", { title: "Radio Paradise", author: "Paradise, Centre d'art contemporain" })).toBe(false);
  });

  it("rejects a publisher from another country and a show merely published under its own name", () => {
    const show = { title: "The Chris Evans Show", author: "Virgin Radio UK" };
    expect(isRelevant("virgin radio", show, { countryCode: "FR" })).toBe(false);
    expect(isRelevant("virgin radio", show, { countryCode: "GB" })).toBe(true);
    expect(isRelevant("nrj", { title: "NRJ Norge", author: "NRJ Norge" }, { countryCode: "FR" })).toBe(false);
    expect(isRelevant("oasis", { title: "The Oasis Podcast", author: "The Oasis Podcast" })).toBe(false);
    expect(isRelevant("oasis", { title: "Oasis Podcast B-Sides - Britpop History", author: "Oasis Podcast" })).toBe(false);
    expect(isRelevant("jazz radio", { title: "The Backstage Spotlight", author: "Radio48.com Smooth Jazz Radio" })).toBe(false);
    expect(isRelevant("ed92", { title: "ED92 Podcast", author: "ED92 Productions" })).toBe(true);
  });

  it("counts a feed hosted on the radio's own website, but not on a shared platform", () => {
    expect(siteOf("https://www.ed92.org/")).toBe("ed92.org");
    expect(siteOf("https://podcasts.files.bbci.co.uk/x.rss")).toBe("bbci.co.uk");
    expect(siteOf("https://anchor.fm/s/abc/podcast/rss")).toBe("");
    const mint = cleanStationName("Mint");
    const own = { title: "Mint, le replay", author: "RTL Belgium", feedUrl: "https://feeds.mint.be/replay.xml" };
    expect(isRelevant(mint, own)).toBe(false);
    expect(isRelevant(mint, own, { homepage: "https://www.mint.be" })).toBe(true);
    const shared = { ...own, feedUrl: "https://anchor.fm/s/1/rss" };
    expect(isRelevant(mint, shared, { homepage: "https://anchor.fm/mint" })).toBe(false);
  });

  it("offers a podcast that has stopped publishing (ED92, last episode in 2019)", () => {
    const ed92 = [{ collectionId: 9, collectionName: "ED92 Podcast", artistName: "ED92 Productions", feedUrl: "https://howdycast.com/ed92", releaseDate: "2019-10-07T00:00:00Z" }];
    expect(pickMatch(cleanStationName("ED92"), ed92, NOW)?.id).toBe(9);
    expect(pickMatch(cleanStationName("ED92 Radio"), ed92, NOW)?.id).toBe(9);
  });

  it("finds nothing for Mint among the real iTunes answers", () => {
    const fresh = new Date(NOW - 2 * DAY).toISOString();
    const results = [
      { collectionId: 1, collectionName: "MP3 – mintCast", artistName: "mintCast", feedUrl: "https://mintcast.org/f", releaseDate: fresh },
      { collectionId: 2, collectionName: "Why Not Mint Money", artistName: "Mint - HT Smartcast", feedUrl: "https://feeds.megaphone.fm/a", releaseDate: fresh },
      { collectionId: 3, collectionName: "The Royal Canadian Mint’s Masters Club Podcast", artistName: "The Royal Canadian Mint", feedUrl: "https://rss.buzzsprout.com/b", releaseDate: fresh },
      { collectionId: 4, collectionName: "Mint Podcast", artistName: "Mint - HT Smartcast", feedUrl: "https://anchor.fm/c", releaseDate: fresh },
    ];
    expect(pickMatch(cleanStationName("Mint"), results, NOW, { homepage: "https://www.mint.be", countryCode: "BE" })).toBeNull();
  });

  it("uses a podcast's age only to choose between equally sure results", () => {
    expect(isAlive(new Date(NOW - 119 * DAY).toISOString(), NOW)).toBe(true);
    expect(isAlive(new Date(NOW - 121 * DAY).toISOString(), NOW)).toBe(false);
    const fresh = new Date(NOW - 2 * DAY).toISOString();
    const old = new Date(NOW - 3000 * DAY).toISOString();
    const results = [
      { collectionId: 1, collectionName: "Cuisine de France", artistName: "Chef", feedUrl: "https://a/1", releaseDate: fresh },
      { collectionId: 2, collectionName: "Archives", artistName: "France Inter", feedUrl: "https://a/2", releaseDate: old },
      { collectionId: 3, collectionName: "Sans flux", artistName: "France Inter", releaseDate: fresh },
      { collectionId: 4, collectionName: "Le 7/9", artistName: "France Inter", feedUrl: "https://a/4", releaseDate: fresh },
      { collectionId: 5, collectionName: "Le 18/20", artistName: "France Inter", feedUrl: "https://a/5", releaseDate: fresh },
    ];
    expect(pickMatch("france inter", results, NOW)?.id).toBe(4);
    expect(pickMatch("france inter", results.slice(0, 3), NOW)?.id).toBe(2);
    expect(pickMatch("france inter", results.slice(0, 1), NOW)).toBeNull();
  });

  it("prefers the radio's own publisher over a title that merely names it", () => {
    const fresh = new Date(NOW - 2 * DAY).toISOString();
    const results = [
      { collectionId: 1, collectionName: "Fans de Radio Contact", artistName: "Un auditeur", feedUrl: "https://a/1", releaseDate: fresh },
      { collectionId: 2, collectionName: "Le Good Morning", artistName: "Radio Contact", feedUrl: "https://a/2", releaseDate: fresh },
    ];
    expect(matchStrength("radio contact", { title: "Les fans de Radio Contact", author: "Un auditeur" })).toBe(2);
    expect(pickMatch("radio contact", results, NOW)?.id).toBe(2);
  });

  it("also searches the name standing before a separator, two searches at most", () => {
    expect(searchNames("Dpark Radio - Channel 1 (Main Stream)")).toEqual(["dpark radio channel 1", "dpark radio"]);
    expect(searchNames("NRJ 100.3 FM (128k MP3) - Live")).toEqual(["nrj"]);
    expect(searchNames("Radio 1 FM")).toEqual([]);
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
