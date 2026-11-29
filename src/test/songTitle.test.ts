import { describe, it, expect } from "vitest";
import { cleanSongTitle } from "@/lib/songTitle";
import { addSongToHistory, SongHistoryEntry, youtubeSearchUrl, spotifySearchUrl } from "@/lib/songHistory";
import type { RadioStation } from "@/types/radio";

describe("cleanSongTitle", () => {
  it("splits artist and title", () => {
    expect(cleanSongTitle("Dua Lipa - Houdini", "NRJ")).toEqual({
      artist: "Dua Lipa",
      title: "Houdini",
      display: "Dua Lipa \u2013 Houdini",
    });
  });

  it("keeps a title without artist", () => {
    expect(cleanSongTitle("Bohemian Rhapsody", "Classic Rock FM")).toEqual({
      artist: "",
      title: "Bohemian Rhapsody",
      display: "Bohemian Rhapsody",
    });
  });

  it("keeps hyphenated artists together", () => {
    expect(cleanSongTitle("Jean-Jacques Goldman - Envole-moi", "Nostalgie")?.artist).toBe("Jean-Jacques Goldman");
  });

  it("ignores empty text", () => {
    expect(cleanSongTitle("", "NRJ")).toBeNull();
    expect(cleanSongTitle("   ", "NRJ")).toBeNull();
    expect(cleanSongTitle(" - ", "NRJ")).toBeNull();
    expect(cleanSongTitle(null, "NRJ")).toBeNull();
  });

  it("ignores the station name repeated as a title", () => {
    expect(cleanSongTitle("NRJ", "NRJ")).toBeNull();
    expect(cleanSongTitle("Radio  Contact!", "Radio Contact")).toBeNull();
    expect(cleanSongTitle("NRJ - Hit Music Only", "NRJ")).toBeNull();
  });

  it("ignores jingles and ads", () => {
    expect(cleanSongTitle("STATION JINGLE - Jingle", "NRJ")).toBeNull();
    expect(cleanSongTitle("PUB", "NRJ")).toBeNull();
    expect(cleanSongTitle("Publicité", "NRJ")).toBeNull();
    expect(cleanSongTitle("Advertisement", "Hits 1")).toBeNull();
    expect(cleanSongTitle('text="Spot Block" song_spot="T"', "Hits 1")).toBeNull();
  });

  it("ignores web addresses", () => {
    expect(cleanSongTitle("https://www.nrj.fr", "NRJ")).toBeNull();
    expect(cleanSongTitle("www.radiocontact.be", "Radio Contact")).toBeNull();
    expect(cleanSongTitle("radiocontact.be", "Radio Contact")).toBeNull();
  });

  it("keeps non-Latin titles", () => {
    expect(cleanSongTitle("米津玄師 - Lemon", "J-Pop")?.display).toBe("米津玄師 \u2013 Lemon");
  });
});

const station = (id: string): RadioStation => ({ id, name: `Station ${id}`, streamUrl: `https://s/${id}`, tags: [] } as unknown as RadioStation);
const entry = (display: string, stationId = "a", at = 1): SongHistoryEntry => ({
  id: `${display}-${at}`, artist: "", title: display, display, at, station: station(stationId),
});

describe("addSongToHistory", () => {
  it("puts the newest song first", () => {
    const h = addSongToHistory([entry("One")], entry("Two"));
    expect(h.map(e => e.display)).toEqual(["Two", "One"]);
  });

  it("does not add the same song twice in a row on the same station", () => {
    const start = [entry("One")];
    expect(addSongToHistory(start, entry("ONE", "a", 2))).toBe(start);
  });

  it("adds the same song again when heard on another station", () => {
    expect(addSongToHistory([entry("One", "a")], entry("One", "b"))).toHaveLength(2);
  });

  it("keeps only the 200 most recent songs", () => {
    let h: SongHistoryEntry[] = [];
    for (let i = 0; i < 205; i++) h = addSongToHistory(h, entry(`Song ${i}`, "a", i));
    expect(h).toHaveLength(200);
    expect(h[0].display).toBe("Song 204");
    expect(h[199].display).toBe("Song 5");
  });
});

describe("search links", () => {
  it("searches artist and title on YouTube and Spotify", () => {
    const e = { artist: "Dua Lipa", title: "Houdini" };
    expect(youtubeSearchUrl(e)).toBe("https://www.youtube.com/results?search_query=Dua%20Lipa%20Houdini");
    expect(spotifySearchUrl(e)).toBe("https://open.spotify.com/search/Dua%20Lipa%20Houdini");
  });
});
