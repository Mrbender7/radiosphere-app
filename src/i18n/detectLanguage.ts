import type { Language } from "./translations";

const SUPPORTED: readonly Language[] = [
  "fr", "en", "es", "de", "ja", "nl", "zh-CN", "zh-TW",
  "ar", "hi", "ru", "pt-BR", "uk", "sv", "tr", "pl",
];

/** Map a raw navigator.language value to a supported app language. */
function mapNavigatorLanguage(nav: string | undefined): Language {
  const raw = (nav ?? "").toLowerCase();
  if (!raw) return "en";

  // Exact / regional variants first
  if (raw === "zh-tw" || raw === "zh-hant" || raw === "zh-hk" || raw === "zh-mo") return "zh-TW";
  if (raw.startsWith("zh")) return "zh-CN";
  if (raw.startsWith("pt")) return "pt-BR"; // pt-PT falls back to pt-BR (only Portuguese variant)

  const base = raw.split("-")[0];
  switch (base) {
    case "ar": return "ar";
    case "nl": return "nl";
    case "fr": return "fr";
    case "es": return "es";
    case "de": return "de";
    case "ja": return "ja";
    case "hi": return "hi";
    case "ru": return "ru";
    case "uk": return "uk";
    case "sv": return "sv";
    case "tr": return "tr";
    case "pl": return "pl";
    case "en": return "en";
    default: return "en"; // unsupported language → English fallback
  }
}

/**
 * Detect the initial app language:
 * 1. Stored preference (localStorage) if valid
 * 2. Device language (navigator.language), with regional variant handling
 * 3. English as default fallback
 */
export function detectInitialLanguage(): Language {
  try {
    const stored = localStorage.getItem("radiosphere_language");
    if (stored && (SUPPORTED as readonly string[]).includes(stored)) {
      return stored as Language;
    }
  } catch {
    // localStorage unavailable — continue with navigator detection
  }
  try {
    return mapNavigatorLanguage(navigator.language);
  } catch {
    return "en";
  }
}
