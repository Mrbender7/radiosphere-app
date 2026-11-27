import { useEffect, useState } from "react";
import { Sparkles, Palette, Check, SlidersHorizontal, AlarmClock } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/contexts/LanguageContext";
import { usePremium } from "@/contexts/PremiumContext";
import { useTheme } from "@/contexts/ThemeContext";

const STORAGE_KEY = "radiosphere_premium_theme_splash_seen";
export const OPEN_PREMIUM_THEME_SPLASH_EVENT = "open-premium-theme-splash";

/** Small animated mock-up of the premium theme */
function ThemePreview() {
  return (
    <div
      className="relative overflow-hidden rounded-2xl p-3 space-y-2"
      style={{
        background:
          "radial-gradient(120% 70% at 15% -10%, hsla(228,92%,60%,0.35), transparent 60%), radial-gradient(110% 70% at 90% -5%, hsla(280,85%,62%,0.28), transparent 62%), linear-gradient(180deg, hsl(234 34% 9%), hsl(240 30% 4%))",
        boxShadow: "0 18px 42px -22px hsla(228,92%,55%,0.6)",
      }}
    >
      <div className="flex items-center gap-2">
        <div
          className="h-9 w-9 rounded-xl animate-pulse"
          style={{ background: "linear-gradient(135deg, hsl(228,92%,66%), hsl(280,85%,66%))" }}
        />
        <div className="flex-1 space-y-1.5">
          <div className="h-2 w-2/3 rounded-full bg-white/70" />
          <div className="h-1.5 w-1/3 rounded-full bg-white/25" />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-12 rounded-xl border"
            style={{
              background: "hsla(234,28%,13%,0.6)",
              backdropFilter: "blur(10px)",
              borderColor: "hsla(258,70%,72%,0.28)",
              animation: `premium-rise 500ms cubic-bezier(0.22,0.9,0.28,1) ${i * 120}ms both`,
            }}
          />
        ))}
      </div>
      <div
        className="h-8 rounded-full"
        style={{
          background: "hsla(234,28%,13%,0.7)",
          backdropFilter: "blur(14px)",
          boxShadow: "0 0 24px hsla(268,85%,62%,0.35)",
        }}
      />
    </div>
  );
}

export function PremiumThemeSplash() {
  const { t } = useTranslation();
  const { isPremium, isLoading } = usePremium();
  const { setPremiumTheme } = useTheme();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (isLoading || !isPremium) return;
    let seen = false;
    try { seen = localStorage.getItem(STORAGE_KEY) === "true"; } catch {}
    if (seen) return;
    const id = window.setTimeout(() => setOpen(true), 1200);
    return () => window.clearTimeout(id);
  }, [isPremium, isLoading]);

  useEffect(() => {
    const handler = () => setOpen(true);
    window.addEventListener(OPEN_PREMIUM_THEME_SPLASH_EVENT, handler);
    return () => window.removeEventListener(OPEN_PREMIUM_THEME_SPLASH_EVENT, handler);
  }, []);

  const markSeen = () => {
    try { localStorage.setItem(STORAGE_KEY, "true"); } catch {}
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) markSeen();
    setOpen(next);
  };

  const handleActivate = () => {
    setPremiumTheme(true);
    markSeen();
    setOpen(false);
  };

  const handleLater = () => {
    markSeen();
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md bg-card border-border max-h-[85vh] overflow-y-auto p-4">
        <DialogHeader className="items-center text-center space-y-2">
          <div
            className="flex items-center justify-center w-14 h-14 rounded-full"
            style={{
              background: "linear-gradient(135deg, hsl(220,90%,60%), hsl(280,80%,60%))",
              boxShadow: "0 0 24px hsla(260,80%,60%,0.5)",
            }}
          >
            <Palette className="w-7 h-7 text-white" />
          </div>
          <DialogTitle className="text-xl font-semibold">{t("premiumTheme.title")}</DialogTitle>
          <DialogDescription className="text-sm">{t("premiumTheme.subtitle")}</DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-1">
          <ThemePreview />
          <p className="text-sm leading-relaxed text-muted-foreground">
            {t("premiumTheme.description")}
          </p>
          <div className="flex items-start gap-2 rounded-lg bg-accent/40 p-3">
            <SlidersHorizontal className="w-4 h-4 mt-0.5 shrink-0 text-primary" />
            <p className="text-xs leading-relaxed">{t("premiumTheme.equalizer")}</p>
          </div>
          <div className="flex items-start gap-2 rounded-lg bg-accent/40 p-3">
            <AlarmClock className="w-4 h-4 mt-0.5 shrink-0 text-primary" />
            <p className="text-xs leading-relaxed">{t("premiumNews.alarmMessage")}</p>
          </div>
          <div className="flex items-start gap-2 rounded-lg bg-accent/40 p-3">
            <Sparkles className="w-4 h-4 mt-0.5 shrink-0 text-primary" />
            <p className="text-xs leading-relaxed">{t("premiumTheme.hint")}</p>
          </div>
        </div>

        <div className="space-y-2">
          <Button
            onClick={handleActivate}
            className="w-full text-white gap-2"
            style={{ background: "linear-gradient(135deg, hsl(220,90%,60%), hsl(280,80%,60%))" }}
          >
            <Check className="w-4 h-4" />
            {t("premiumTheme.activate")}
          </Button>
          <Button variant="ghost" size="sm" onClick={handleLater} className="w-full text-xs">
            {t("premiumTheme.later")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
