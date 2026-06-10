import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react";
import translations, { type Language, isRTL } from "@/i18n/translations";

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
  isRtl: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

function detectInitialLanguage(): Language {
  try {
    const stored = localStorage.getItem("radiosphere_language");
    if (
      stored === "fr" || stored === "en" || stored === "es" || stored === "de" ||
      stored === "ja" || stored === "nl" || stored === "zh-CN" || stored === "zh-TW" ||
      stored === "ar" || stored === "hi" || stored === "ru" || stored === "pt-BR" ||
      stored === "uk" || stored === "sv" || stored === "tr" || stored === "pl"
    ) return stored;
    const nav = navigator.language?.toLowerCase();
    if (nav?.startsWith("ar")) return "ar";
    if (nav === "zh-tw" || nav === "zh-hant") return "zh-TW";
    if (nav?.startsWith("zh")) return "zh-CN";
    if (nav?.startsWith("nl")) return "nl";
    if (nav?.startsWith("fr")) return "fr";
    if (nav?.startsWith("es")) return "es";
    if (nav?.startsWith("de")) return "de";
    if (nav?.startsWith("ja")) return "ja";
    if (nav?.startsWith("hi")) return "hi";
    if (nav?.startsWith("ru")) return "ru";
    if (nav?.startsWith("pt")) return "pt-BR";
    if (nav?.startsWith("uk")) return "uk";
    if (nav?.startsWith("sv")) return "sv";
    if (nav?.startsWith("tr")) return "tr";
    if (nav?.startsWith("pl")) return "pl";
    return "en";
  } catch {
    return "en";
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(detectInitialLanguage);

  // Apply dir + lang on <html> whenever language changes
  useEffect(() => {
    try {
      const html = document.documentElement;
      html.lang = language;
      html.dir = isRTL(language) ? "rtl" : "ltr";
    } catch {}
  }, [language]);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    try { localStorage.setItem("radiosphere_language", lang); } catch {}
  }, []);

  const t = useCallback((key: string): string => {
    return translations[language][key] ?? key;
  }, [language]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, isRtl: isRTL(language) }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useTranslation() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useTranslation must be used within LanguageProvider");
  return ctx;
}
