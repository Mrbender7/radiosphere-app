import { useEqualizer } from "@/contexts/EqualizerContext";
import { usePremium } from "@/contexts/PremiumContext";
import { useTranslation } from "@/contexts/LanguageContext";
import { useTheme } from "@/contexts/ThemeContext";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SlidersHorizontal, X, RotateCcw, Crown, AlertCircle } from "lucide-react";

interface EqualizerModalProps {
  open: boolean;
  onClose: () => void;
}

export function EqualizerModal({ open, onClose }: EqualizerModalProps) {
  const { t } = useTranslation();
  const { isPremium } = usePremium();
  const { premiumTheme } = useTheme();
  const {
    isEnabled,
    isAvailable,
    gains,
    minGain,
    maxGain,
    bands,
    setEnabled,
    setGain,
    reset,
    error,
  } = useEqualizer();

  if (!open) return null;

  const formatBandLabel = (hz: number) => {
    if (hz >= 1000) return `${hz / 1000}k`;
    return `${hz}`;
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center"
      onClick={onClose}
      aria-modal="true"
      role="dialog"
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div
        className={cn(
          "relative w-full max-w-md mx-4 rounded-t-3xl p-6 pb-[max(env(safe-area-inset-bottom,16px),1.5rem)] animate-in slide-in-from-bottom duration-300",
          "bg-card border-t border-border shadow-2xl",
          premiumTheme && "premium-glass border-white/10"
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Handle bar */}
        <div className="w-12 h-1.5 rounded-full bg-muted mx-auto mb-5" />

        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <div
              className={cn(
                "w-9 h-9 rounded-full flex items-center justify-center",
                "bg-gradient-to-r from-[hsl(220,90%,60%)] to-[hsl(280,80%,60%)] text-white"
              )}
            >
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-heading font-bold text-foreground">
                {t("equalizer.title")}
              </h3>
              <p className="text-[10px] text-muted-foreground">{t("equalizer.subtitle")}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            data-tv-close
            className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
            aria-label={t("common.close")}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Premium lock overlay */}
        {!isPremium && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-t-3xl bg-background/85 backdrop-blur-sm">
            <span className="inline-flex items-center gap-1.5 text-sm font-black uppercase tracking-widest -rotate-12 border-4 border-amber-400 px-4 py-2 rounded-xl text-amber-400 bg-background/80 select-none shadow-lg shadow-amber-500/30">
              <Crown className="w-4 h-4" />
              Premium
            </span>
            <p className="mt-10 text-xs text-muted-foreground px-8 text-center">
              {t("equalizer.premiumOnly")}
            </p>
          </div>
        )}

        {/* Global toggle */}
        <div className="flex items-center justify-between p-3 rounded-xl bg-secondary/50 mb-5">
          <span className="text-sm font-medium text-foreground">{t("equalizer.enable")}</span>
          <Switch
            checked={isEnabled}
            onCheckedChange={setEnabled}
            disabled={!isPremium || !isAvailable}
            aria-label={t("equalizer.enable")}
          />
        </div>

        {/* Error notice */}
        {isPremium && !isAvailable && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-destructive/10 border border-destructive/20 mb-5">
            <AlertCircle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
            <p className="text-xs text-destructive-foreground leading-relaxed">
              {t("equalizer.unavailable")}
            </p>
          </div>
        )}

        {/* Sliders */}
        <div className="flex items-stretch justify-between gap-2 h-56 mb-5 px-1">
          {bands.map((band) => {
            const value = gains[band] ?? 0;
            const disabled = !isEnabled || !isAvailable;
            return (
              <div key={band} className="flex-1 flex flex-col items-center gap-2">
                <div className="flex-1 w-full flex justify-center">
                  <Slider
                    orientation="vertical"
                    value={[value]}
                    min={minGain}
                    max={maxGain}
                    step={0.5}
                    onValueChange={([v]) => setGain(band, v)}
                    disabled={disabled}
                    className={cn(
                      "h-full",
                      disabled && "opacity-50",
                      "[&_[role=slider]]:bg-gradient-to-b [&_[role=slider]]:from-[hsl(220,90%,60%)] [&_[role=slider]]:to-[hsl(280,80%,60%)] [&_[role=slider]]:border-0",
                      "[&_.absolute]:bg-gradient-to-b [&_.absolute]:from-[hsl(220,90%,60%)] [&_.absolute]:to-[hsl(280,80%,60%)]"
                    )}
                  />
                </div>
                <span className="text-[9px] font-medium text-muted-foreground tabular-nums">
                  {formatBandLabel(band)}
                </span>
                <span
                  className={cn(
                    "text-[9px] font-semibold tabular-nums w-full text-center",
                    value > 0 ? "text-green-400" : value < 0 ? "text-amber-400" : "text-muted-foreground"
                  )}
                >
                  {value > 0 ? `+${value}` : value}dB
                </span>
              </div>
            );
          })}
        </div>

        {/* Reset button */}
        <Button
          variant="outline"
          size="sm"
          onClick={reset}
          disabled={!isEnabled || !isAvailable}
          className="w-full rounded-xl text-xs gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {t("equalizer.reset")}
        </Button>
      </div>
    </div>
  );
}
