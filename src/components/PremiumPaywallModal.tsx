import { FolderHeart, Check, Crown } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/contexts/LanguageContext";
import { usePremium } from "@/contexts/PremiumContext";

interface PremiumPaywallModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PremiumPaywallModal({ open, onOpenChange }: PremiumPaywallModalProps) {
  const { t } = useTranslation();
  const { purchasePremium } = usePremium();

  const handleUnlock = async () => {
    await purchasePremium();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm bg-card border-border">
        <DialogHeader className="items-center text-center space-y-3">
          <div
            className="flex items-center justify-center w-14 h-14 rounded-full"
            style={{
              background: "linear-gradient(135deg, hsl(220,90%,60%), hsl(280,80%,60%))",
              boxShadow: "0 0 24px hsla(260,80%,60%,0.5)",
            }}
          >
            <FolderHeart className="w-7 h-7 text-white" />
          </div>
          <DialogTitle className="text-lg font-semibold flex items-center justify-center gap-2">
            <Crown className="w-4 h-4 text-primary" />
            {t("paywall.title")}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {t("paywall.collectionsDesc")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 py-2">
          {[
            t("paywall.benefitCollections"),
            t("paywall.benefitTBM"),
            t("paywall.benefitSleep"),
            t("premium.alarm"),
            t("premium.songHistory"),
          ].map((label) => (
            <div key={label} className="flex items-start gap-2 rounded-lg bg-accent/40 p-2.5">
              <Check className="w-4 h-4 mt-0.5 shrink-0 text-primary" />
              <p className="text-sm leading-snug">{label}</p>
            </div>
          ))}
        </div>

        <p className="text-center text-xs text-muted-foreground">
          {t("paywall.lifetimeNote")}
        </p>

        <div className="flex flex-col gap-2 mt-2">
          <Button
            onClick={handleUnlock}
            className="w-full text-white"
            style={{
              background: "linear-gradient(135deg, hsl(220,90%,60%), hsl(280,80%,60%))",
            }}
          >
            <Crown className="w-4 h-4 mr-1.5" />
            {t("paywall.unlockButton")}
          </Button>
          <Button variant="ghost" onClick={() => onOpenChange(false)} className="w-full">
            {t("paywall.laterButton")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
