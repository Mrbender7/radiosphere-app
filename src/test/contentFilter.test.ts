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

describe("isStationSafe / spelling variants", () => {
  it.each([
    ["Hezbollah", "hezbollah"],
    ["Hizballah", "hizballah"],
    ["Hamas", "hamas"],
    ["Khamas Radio", "khamas"],
    ["ISIS Radio", "isis"],
    ["Daesh FM", "daesh"],
    ["Al-Qaeda", "alqaeda"],
    ["Al Kaida", "alkaida"],
  ])("blocks %s by keyword", (name) => {
    expect(isStationSafe(mk({ name }))).toBe(false);
  });
});

describe("isStationSafe / related extremist groups", () => {
  it.each([
    "Al-Shabaab",
    "Boko Haram",
    "Jabhat al-Nusra",
    "Tahrir al-Sham",
    "Hayat Tahrir al-Sham (HTS)",
    "Ansar al-Islam",
    "Ansar al-Sharia",
    "Lashkar-e-Taiba",
    "Jaish-e-Mohammed",
  ])("blocks group %s", (name) => {
    expect(isStationSafe(mk({ name }))).toBe(false);
  });

  it("blocks HTS acronym via regex", () => {
    expect(isStationSafe(mk({ name: "HTS News", tags: ["talk"] }))).toBe(false);
  });

  it("does not block legitimate stations with ambiguous substrings", () => {
    // "HTS" alone is blocked, but a name like "Hot Hits" should remain safe.
    expect(isStationSafe(mk({ name: "Hot Hits Radio", tags: ["pop"] }))).toBe(true);
  });
});

describe("filterStationList", () => {
  it("removes blocked entries silently", () => {
    const list = [mk({ id: "1", name: "Safe" }), mk({ id: "2", name: "Al Nour" })];
    const out = filterStationList(list);
    expect(out.map(s => s.id)).toEqual(["1"]);
  });
});

describe("native-script blocklist coverage", () => {
  it.each([
    "إذاعة حزب الله",
    "راديو حماس",
    "الدولة الإسلامية FM",
    "داعش راديو",
    "إذاعة القاعدة",
    "רדיו חיזבאללה",
    "חמאס רדיו",
    "Радио Хезболла",
    "Хамас ФМ",
    "Радио ИГИЛ",
    "Талибан радио",
    "Ραδιόφωνο Χαμάς",
    "ヒズボラ ラジオ",
    "哈马斯电台",
    "伊斯兰国电台",
    "헤즈볼라 라디오",
    "Islamiska Staten Radio",
    "Państwo Islamskie FM",
    "État Islamique Radio",
  ])("blocks %s", (name) => {
    expect(isStationSafe(mk({ name }))).toBe(false);
  });

  it("blocks native-script terms found in tags", () => {
    expect(isStationSafe(mk({ name: "Beirut FM", tags: ["حزب الله", "news"] }))).toBe(false);
    expect(isStationSafe(mk({ name: "Moscow FM", tags: ["талибан"] }))).toBe(false);
  });

  it("keeps legitimate stations in non-latin scripts", () => {
    expect(isStationSafe(mk({ name: "إذاعة القرآن الكريم", tags: ["quran"] }))).toBe(true);
    expect(isStationSafe(mk({ name: "Радио Свобода", tags: ["news"] }))).toBe(true);
    expect(isStationSafe(mk({ name: "東京 FM", tags: ["jpop"] }))).toBe(true);
  });
});

describe("Yemen / Houthi propaganda outlets", () => {
  it.each([
    "Al Masirah TV",
    "Al-Masirah FM",
    "Almasira Radio",
    "21 September Radio",
    "Ansar Allah Radio",
    "Houthi Media",
    "إذاعة المسيرة",
    "أنصار الله",
    "راديو الحوثي",
  ])("blocks %s", (name) => {
    expect(isStationSafe(mk({ name }))).toBe(false);
  });

  it("blocks by Yemeni propaganda domain", () => {
    expect(isStationSafe(mk({ name: "News FM", homepage: "https://www.almasirah.net.ye/" }))).toBe(false);
  });
});

describe("country-scoped name rules", () => {
  it("blocks Sam FM from Yemen", () => {
    expect(isStationSafe(mk({ name: "Sam FM", country: "Yemen", countryCode: "YE" }))).toBe(false);
  });

  it("blocks Samaa FM 107.4 from Yemen", () => {
    expect(isStationSafe(mk({ name: "Samaa FM 107.4", country: "Yemen", countryCode: "YE" }))).toBe(false);
  });

  it("blocks a Yemeni station even without a country code", () => {
    expect(isStationSafe(mk({ name: "Sam FM", country: "Yemen", countryCode: "" }))).toBe(false);
  });

  it("keeps Sam FM from other countries", () => {
    expect(isStationSafe(mk({ name: "Sam FM", country: "United Kingdom", countryCode: "GB" }))).toBe(true);
    expect(isStationSafe(mk({ name: "Sam FM Bristol", country: "Netherlands", countryCode: "NL" }))).toBe(true);
  });

  it("keeps other Yemeni stations that are not on the list", () => {
    expect(isStationSafe(mk({ name: "Yemen Music FM", country: "Yemen", countryCode: "YE", tags: ["music"] }))).toBe(true);
  });
});

