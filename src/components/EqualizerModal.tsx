import { useEqualizer } from "@/contexts/EqualizerContext";
import { usePremium } from "@/contexts/PremiumContext";
import { useTranslation } from "@/contexts/LanguageContext";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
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
    <Dialog open={open} onOpenChange={value => { if (!value) onClose(); }}>
      <DialogContent className="equalizer-panel z-[60] w-[calc(100%-2rem)] max-w-md max-h-[85dvh] overflow-y-auto rounded-3xl p-5 sm:rounded-3xl gap-0 [&>button]:hidden">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <div
              className={cn(
                "w-9 h-9 rounded-full flex items-center justify-center",
                "bg-gradient-to-r from-primary to-primary/70 text-primary-foreground"
              )}
            >
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div>
              <DialogTitle className="text-base font-heading font-bold text-foreground">
                {t("equalizer.title")}
              </DialogTitle>
              <DialogDescription className="text-[10px] text-muted-foreground">{t("equalizer.subtitle")}</DialogDescription>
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

        {!isPremium && (
          <div className="mb-5 rounded-xl border border-primary/30 bg-primary/10 p-4 text-center">
            <Crown className="w-5 h-5 text-primary mx-auto mb-2" />
            <p className="text-sm text-foreground">{t("equalizer.premiumOnly")}</p>
          </div>
        )}

        {/* Global toggle */}
        <div className="flex items-center justify-between p-3 rounded-xl bg-secondary/50 mb-5">
          <span className="text-sm font-medium text-foreground">{t("equalizer.enable")}</span>
          <Switch
            checked={isEnabled}
            onCheckedChange={setEnabled}
            disabled={!isPremium}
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
            const disabled = !isPremium || !isEnabled || !isAvailable;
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
                      "[&_[role=slider]]:bg-gradient-to-b [&_[role=slider]]:from-primary [&_[role=slider]]:to-primary/70 [&_[role=slider]]:border-0",
                      "[&_.absolute]:bg-gradient-to-b [&_.absolute]:from-primary [&_.absolute]:to-primary/70"
                    )}
                  />
                </div>
                <span className="text-[9px] font-medium text-muted-foreground tabular-nums">
                  {formatBandLabel(band)}
                </span>
                <span
                  className={cn(
                    "text-[9px] font-semibold tabular-nums w-full text-center",
                    value > 0 ? "text-primary" : value < 0 ? "text-foreground" : "text-muted-foreground"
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
          disabled={!isPremium || !isEnabled || !isAvailable}
          className="w-full rounded-xl text-xs gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {t("equalizer.reset")}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
