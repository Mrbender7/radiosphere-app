import { describe, it, expect } from "vitest";
import { normalizeText, isStationSafe, filterStationList } from "@/services/contentFilter";
import type { RadioStation } from "@/types/radio";

function mk(partial: Partial<RadioStation>): RadioStation {
  return {
    id: "id",
    name: "",
    streamUrl: "https://example.com/stream",
    logo: "",
    country: "",
    countryCode: "",
    tags: [],
    language: "",
    codec: "",
    bitrate: 0,
    votes: 0,
    homepage: "",
    ...partial,
  };
}

describe("normalizeText", () => {
  it("strips diacritics and punctuation", () => {
    expect(normalizeText("Al-Nour Radio")).toBe("alnourradio");
    expect(normalizeText("Ál Nöur")).toBe("alnour");
  });
});

describe("isStationSafe / Al Nour variants", () => {
  it.each([
    "Al Nour",
    "Al-Nour",
    "ALNOUR",
    "Radio Al Nour",
    "النور",
  ])("blocks name variant %s", (name) => {
    expect(isStationSafe(mk({ name }))).toBe(false);
  });

  it("blocks by homepage domain", () => {
    expect(isStationSafe(mk({ name: "Some Station", homepage: "https://www.alnour.com.lb/" }))).toBe(false);
  });

  it("blocks by hate-speech keyword in tags", () => {
    expect(isStationSafe(mk({ name: "Clean Name", tags: ["talk", "hezbollah"] }))).toBe(false);
  });

  it("allows a safe station", () => {
    expect(isStationSafe(mk({ name: "BBC World Service", tags: ["news"] }))).toBe(true);
  });
});

describe("filterStationList", () => {
  it("removes blocked entries silently", () => {
    const list = [mk({ id: "1", name: "Safe" }), mk({ id: "2", name: "Al Nour" })];
    const out = filterStationList(list);
    expect(out.map(s => s.id)).toEqual(["1"]);
  });
});
