import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react";
import translations, { type Language, isRTL } from "@/i18n/translations";
import { detectInitialLanguage } from "@/i18n/detectLanguage";

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
  isRtl: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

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
