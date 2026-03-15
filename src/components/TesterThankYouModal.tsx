import { Gift, Mail, X } from "lucide-react";
import { useTranslation } from "@/contexts/LanguageContext";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const MAILTO_LINK = "mailto:info@radiosphere.be?subject=Code%20Premium%20Radio%20Sphere";

interface TesterThankYouModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TesterThankYouModal({ open, onOpenChange }: TesterThankYouModalProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm rounded-2xl border-amber-500/20 bg-background p-0 overflow-hidden">
        {/* Header gradient */}
        <div className="bg-gradient-to-br from-amber-500/20 via-orange-500/10 to-transparent px-6 pt-8 pb-4 text-center">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-amber-500/30">
            <Gift className="w-8 h-8 text-white" />
          </div>
          <DialogHeader className="space-y-1">
            <DialogTitle className="text-lg font-bold text-foreground">
              {t("tester.modalTitle")}
            </DialogTitle>
            <DialogDescription className="sr-only">
              {t("tester.modalTitle")}
            </DialogDescription>
          </DialogHeader>
        </div>

        {/* Body */}
        <div className="px-6 pb-6 space-y-5">
          <p className="text-sm text-muted-foreground leading-relaxed text-center">
            {t("tester.modalMessage")}
          </p>

          <Button
            asChild
            className="w-full h-12 text-sm font-semibold bg-gradient-to-r from-amber-400 to-orange-500 text-black hover:from-amber-500 hover:to-orange-600 rounded-xl shadow-lg shadow-amber-500/30 gap-2"
          >
            <a href={MAILTO_LINK} target="_blank" rel="noopener noreferrer">
              <Mail className="w-4 h-4" />
              {t("tester.sendEmail")}
            </a>
          </Button>

          <Button
            onClick={() => onOpenChange(false)}
            variant="outline"
            className="w-full h-10 text-sm rounded-xl"
          >
            {t("tester.close")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
