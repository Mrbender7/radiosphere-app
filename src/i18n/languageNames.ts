import type { Language } from "./translations";

/**
 * Mapping of Radio Browser language values (lowercase English names)
 * to their localized display names per app language.
 *
 * The VALUE sent to the Radio Browser API is always the English key
 * (e.g. "arabic"). The LABEL shown in the UI is the localized version.
 */
const LANGUAGE_NAMES: Record<string, Record<Language, string>> = {
  arabic: {
    fr: "Arabe", en: "Arabic", es: "Árabe", de: "Arabisch",
    ja: "アラビア語", nl: "Arabisch", "zh-CN": "阿拉伯语", "zh-TW": "阿拉伯語",
    ar: "العربية",
  },
  chinese: {
    fr: "Chinois", en: "Chinese", es: "Chino", de: "Chinesisch",
    ja: "中国語", nl: "Chinees", "zh-CN": "中文", "zh-TW": "中文",
    ar: "الصينية",
  },
  mandarin: {
    fr: "Mandarin (Taïwan)", en: "Mandarin (Taiwan)", es: "Mandarín (Taiwán)", de: "Mandarin (Taiwan)",
    ja: "標準中国語(台湾)", nl: "Mandarijn (Taiwan)", "zh-CN": "国语(台湾)", "zh-TW": "國語(台灣)",
    ar: "الماندرين (تايوان)",
  },
  english: {
    fr: "Anglais", en: "English", es: "Inglés", de: "Englisch",
    ja: "英語", nl: "Engels", "zh-CN": "英语", "zh-TW": "英語",
    ar: "الإنجليزية",
  },
  french: {
    fr: "Français", en: "French", es: "Francés", de: "Französisch",
    ja: "フランス語", nl: "Frans", "zh-CN": "法语", "zh-TW": "法語",
    ar: "الفرنسية",
  },
  german: {
    fr: "Allemand", en: "German", es: "Alemán", de: "Deutsch",
    ja: "ドイツ語", nl: "Duits", "zh-CN": "德语", "zh-TW": "德語",
    ar: "الألمانية",
  },
  japanese: {
    fr: "Japonais", en: "Japanese", es: "Japonés", de: "Japanisch",
    ja: "日本語", nl: "Japans", "zh-CN": "日语", "zh-TW": "日語",
    ar: "اليابانية",
  },
  portuguese: {
    fr: "Portugais", en: "Portuguese", es: "Portugués", de: "Portugiesisch",
    ja: "ポルトガル語", nl: "Portugees", "zh-CN": "葡萄牙语", "zh-TW": "葡萄牙語",
    ar: "البرتغالية",
  },
  spanish: {
    fr: "Espagnol", en: "Spanish", es: "Español", de: "Spanisch",
    ja: "スペイン語", nl: "Spaans", "zh-CN": "西班牙语", "zh-TW": "西班牙語",
    ar: "الإسبانية",
  },
};

/** Translate a Radio Browser language value into the current UI language. */
export function translateLanguageName(value: string, lang: Language): string {
  const entry = LANGUAGE_NAMES[value.toLowerCase()];
  if (entry && entry[lang]) return entry[lang];
  // Fallback: capitalize the raw value (handles custom user-added tags)
  return value.charAt(0).toUpperCase() + value.slice(1);
}
