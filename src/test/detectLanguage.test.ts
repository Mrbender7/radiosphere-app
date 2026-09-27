import { describe, it, expect, beforeEach, vi } from "vitest";
import { detectInitialLanguage } from "@/i18n/detectLanguage";

function setNavigatorLanguage(lang: string | undefined) {
  Object.defineProperty(window.navigator, "language", {
    value: lang,
    configurable: true,
  });
}

describe("detectInitialLanguage", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("returns stored language when valid", () => {
    localStorage.setItem("radiosphere_language", "ja");
    setNavigatorLanguage("en-US");
    expect(detectInitialLanguage()).toBe("ja");
  });

  it("ignores invalid stored language and falls back to navigator", () => {
    localStorage.setItem("radiosphere_language", "xx");
    setNavigatorLanguage("fr-FR");
    expect(detectInitialLanguage()).toBe("fr");
  });

  it("detects device language at first launch", () => {
    setNavigatorLanguage("de-DE");
    expect(detectInitialLanguage()).toBe("de");
  });

  it("maps regional variants correctly", () => {
    setNavigatorLanguage("fr-CA");
    expect(detectInitialLanguage()).toBe("fr");
    setNavigatorLanguage("pt-PT");
    expect(detectInitialLanguage()).toBe("pt-BR");
    setNavigatorLanguage("zh-HK");
    expect(detectInitialLanguage()).toBe("zh-TW");
    setNavigatorLanguage("zh-Hant");
    expect(detectInitialLanguage()).toBe("zh-TW");
    setNavigatorLanguage("zh-CN");
    expect(detectInitialLanguage()).toBe("zh-CN");
  });

  it("falls back to English for unsupported languages", () => {
    setNavigatorLanguage("it-IT");
    expect(detectInitialLanguage()).toBe("en");
    setNavigatorLanguage("ko-KR");
    expect(detectInitialLanguage()).toBe("en");
  });

  it("falls back to English when navigator.language is missing", () => {
    setNavigatorLanguage(undefined);
    expect(detectInitialLanguage()).toBe("en");
  });

  it("falls back to English when localStorage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    setNavigatorLanguage("sv-SE");
    expect(detectInitialLanguage()).toBe("sv");
    vi.restoreAllMocks();
  });
});
