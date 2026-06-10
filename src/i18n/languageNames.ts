import type { Language } from "./translations";

/**
 * Mapping of Radio Browser language values (lowercase English names)
 * to their localized display names per app language.
 */
const LANGUAGE_NAMES: Record<string, Record<Language, string>> = {
  arabic: {
    fr: "Arabe", en: "Arabic", es: "Árabe", de: "Arabisch",
    ja: "アラビア語", nl: "Arabisch", "zh-CN": "阿拉伯语", "zh-TW": "阿拉伯語",
    ar: "العربية", hi: "अरबी", ru: "Арабский", "pt-BR": "Árabe",
    sv: "Arabiska", uk: "Арабська", tr: "Arapça", pl: "Arabski",
  },
  chinese: {
    fr: "Chinois", en: "Chinese", es: "Chino", de: "Chinesisch",
    ja: "中国語", nl: "Chinees", "zh-CN": "中文", "zh-TW": "中文",
    ar: "الصينية", hi: "चीनी", ru: "Китайский", "pt-BR": "Chinês",
    sv: "Kinesiska", uk: "Китайська", tr: "Çince", pl: "Chiński",
  },
  mandarin: {
    fr: "Mandarin (Taïwan)", en: "Mandarin (Taiwan)", es: "Mandarín (Taiwán)", de: "Mandarin (Taiwan)",
    ja: "標準中国語(台湾)", nl: "Mandarijn (Taiwan)", "zh-CN": "国语(台湾)", "zh-TW": "國語(台灣)",
    ar: "الماندرين (تايوان)", hi: "मंदारिन (ताइवान)", ru: "Мандарин (Тайвань)", "pt-BR": "Mandarim (Taiwan)",
    sv: "Mandarin (Taiwan)", uk: "Мандаринська (Тайвань)", tr: "Mandarin (Tayvan)", pl: "Mandaryński (Tajwan)",
  },
  english: {
    fr: "Anglais", en: "English", es: "Inglés", de: "Englisch",
    ja: "英語", nl: "Engels", "zh-CN": "英语", "zh-TW": "英語",
    ar: "الإنجليزية", hi: "अंग्रेज़ी", ru: "Английский", "pt-BR": "Inglês",
    sv: "Engelska", uk: "Англійська", tr: "İngilizce", pl: "Angielski",
  },
  french: {
    fr: "Français", en: "French", es: "Francés", de: "Französisch",
    ja: "フランス語", nl: "Frans", "zh-CN": "法语", "zh-TW": "法語",
    ar: "الفرنسية", hi: "फ़्रेंच", ru: "Французский", "pt-BR": "Francês",
    sv: "Franska", uk: "Французька", tr: "Fransızca", pl: "Francuski",
  },
  german: {
    fr: "Allemand", en: "German", es: "Alemán", de: "Deutsch",
    ja: "ドイツ語", nl: "Duits", "zh-CN": "德语", "zh-TW": "德語",
    ar: "الألمانية", hi: "जर्मन", ru: "Немецкий", "pt-BR": "Alemão",
    sv: "Tyska", uk: "Німецька", tr: "Almanca", pl: "Niemiecki",
  },
  japanese: {
    fr: "Japonais", en: "Japanese", es: "Japonés", de: "Japanisch",
    ja: "日本語", nl: "Japans", "zh-CN": "日语", "zh-TW": "日語",
    ar: "اليابانية", hi: "जापानी", ru: "Японский", "pt-BR": "Japonês",
    sv: "Japanska", uk: "Японська", tr: "Japonca", pl: "Japoński",
  },
  portuguese: {
    fr: "Portugais", en: "Portuguese", es: "Portugués", de: "Portugiesisch",
    ja: "ポルトガル語", nl: "Portugees", "zh-CN": "葡萄牙语", "zh-TW": "葡萄牙語",
    ar: "البرتغالية", hi: "पुर्तगाली", ru: "Португальский", "pt-BR": "Português",
    sv: "Portugisiska", uk: "Португальська", tr: "Portekizce", pl: "Portugalski",
  },
  spanish: {
    fr: "Espagnol", en: "Spanish", es: "Spanish", de: "Spanisch",
    ja: "スペイン語", nl: "Spaans", "zh-CN": "西班牙语", "zh-TW": "西班牙語",
    ar: "الإسبانية", hi: "स्पेनिश", ru: "Испанский", "pt-BR": "Espanhol",
    sv: "Spanska", uk: "Іспанська", tr: "İspanyolca", pl: "Hiszpański",
  },
};

/** Translate a Radio Browser language value into the current UI language. */
export function translateLanguageName(value: string, lang: Language): string {
  const entry = LANGUAGE_NAMES[value.toLowerCase()];
  if (entry && entry[lang]) return entry[lang];
  return value.charAt(0).toUpperCase() + value.slice(1);
}
