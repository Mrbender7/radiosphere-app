import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Crown, Sparkles, PartyPopper } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/contexts/LanguageContext";
import { useEffect, useState } from "react";

interface PurchaseSuccessModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PurchaseSuccessModal({ open, onOpenChange }: PurchaseSuccessModalProps) {
  const { t } = useTranslation();
  const [showConfetti, setShowConfetti] = useState(false);

  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => setShowConfetti(true), 200);
      return () => clearTimeout(timer);
    } else {
      setShowConfetti(false);
    }
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xs rounded-2xl border-amber-500/30 bg-gradient-to-b from-background to-accent/50 p-0 overflow-hidden">
        {/* Confetti particles */}
        {showConfetti && (
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            {Array.from({ length: 20 }).map((_, i) => (
              <div
                key={i}
                className="absolute w-2 h-2 rounded-full animate-confetti"
                style={{
                  left: `${10 + Math.random() * 80}%`,
                  backgroundColor: ['hsl(35,90%,55%)', 'hsl(280,80%,60%)', 'hsl(220,90%,60%)', 'hsl(45,100%,60%)', 'hsl(0,80%,60%)'][i % 5],
                  animationDelay: `${Math.random() * 0.8}s`,
                  animationDuration: `${1.2 + Math.random() * 0.8}s`,
                }}
              />
            ))}
          </div>
        )}

        <div className="relative flex flex-col items-center px-6 pt-8 pb-6 text-center">
          {/* Animated crown */}
          <div className="relative mb-4">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center shadow-lg shadow-amber-500/40 animate-scale-in">
              <Crown className="w-10 h-10 text-white animate-bounce" style={{ animationDuration: '2s' }} />
            </div>
            {/* Sparkle accents */}
            <Sparkles className="absolute -top-2 -right-2 w-6 h-6 text-amber-400 animate-pulse" />
            <PartyPopper className="absolute -bottom-1 -left-3 w-5 h-5 text-amber-500 animate-pulse" style={{ animationDelay: '0.3s' }} />
          </div>

          {/* Title */}
          <h2 className="text-xl font-heading font-bold bg-gradient-to-r from-amber-400 to-orange-500 bg-clip-text text-transparent mb-2">
            {t("premium.purchaseSuccessTitle")}
          </h2>

          {/* Description */}
          <p className="text-sm text-muted-foreground mb-6 leading-relaxed">
            {t("premium.purchaseSuccessDesc")}
          </p>

          {/* CTA */}
          <Button
            onClick={() => onOpenChange(false)}
            className="w-full h-12 text-sm font-semibold bg-gradient-to-r from-amber-400 to-orange-500 text-black hover:from-amber-500 hover:to-orange-600 rounded-xl shadow-lg shadow-amber-500/30"
          >
            <Sparkles className="w-4 h-4 mr-2" />
            {t("premium.purchaseSuccessCta")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
