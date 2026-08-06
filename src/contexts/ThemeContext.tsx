import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react";
import { usePremium } from "@/contexts/PremiumContext";

const STORAGE_KEY = "radiosphere_theme";
const PREMIUM_THEME_CLASS = "theme-premium";

interface ThemeContextType {
  /** True when the premium "Obsidian Aurora" theme is active */
  premiumTheme: boolean;
  setPremiumTheme: (enabled: boolean) => void;
  togglePremiumTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function readStored(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "premium";
  } catch {
    return false;
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { isPremium, isLoading } = usePremium();
  const [premiumTheme, setPremiumThemeState] = useState<boolean>(readStored);

  // Apply / remove the theme class on <html>
  useEffect(() => {
    const active = premiumTheme && isPremium;
    const root = document.documentElement;
    if (active) root.classList.add(PREMIUM_THEME_CLASS);
    else root.classList.remove(PREMIUM_THEME_CLASS);
  }, [premiumTheme, isPremium]);

  // Force back to standard theme if premium is lost
  useEffect(() => {
    if (isLoading) return;
    if (!isPremium && premiumTheme) {
      setPremiumThemeState(false);
      try { localStorage.setItem(STORAGE_KEY, "standard"); } catch {}
    }
  }, [isPremium, isLoading, premiumTheme]);

  const setPremiumTheme = useCallback((enabled: boolean) => {
    setPremiumThemeState(enabled);
    try { localStorage.setItem(STORAGE_KEY, enabled ? "premium" : "standard"); } catch {}
  }, []);

  const togglePremiumTheme = useCallback(() => {
    setPremiumThemeState((prev) => {
      const next = !prev;
      try { localStorage.setItem(STORAGE_KEY, next ? "premium" : "standard"); } catch {}
      return next;
    });
  }, []);

  return (
    <ThemeContext.Provider value={{ premiumTheme: premiumTheme && isPremium, setPremiumTheme, togglePremiumTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
