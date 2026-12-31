import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useTranslation } from "@/contexts/LanguageContext";
import { Browser } from "@capacitor/browser";
import { Capacitor } from "@capacitor/core";
import { ChevronRight } from "lucide-react";
import podcastSphereLogo from "@/assets/podcast-sphere-transparent.png.asset.json";

interface OtherAppsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const APPS = [
  {
    id: "podcastsphere",
    name: "Podcast Sphere",
    logo: podcastSphereLogo.url,
    url: "https://play.google.com/store/apps/details?id=com.fhm.podcastsphere",
  },
];

export function OtherAppsModal({ open, onOpenChange }: OtherAppsModalProps) {
  const { t } = useTranslation();

  const handleOpen = async (url: string) => {
    try {
      if (Capacitor.isNativePlatform()) {
        await Browser.open({ url });
      } else {
        window.open(url, "_blank", "noopener,noreferrer");
      }
    } catch {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("otherApps.title")}</DialogTitle>
          <DialogDescription>{t("otherApps.subtitle")}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2 mt-2">
          {APPS.map((app) => (
            <button
              key={app.id}
              onClick={() => handleOpen(app.url)}
              className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border hover:border-primary/50 hover:bg-accent/30 transition-all text-left group"
            >
              <img
                src={app.logo}
                alt={app.name}
                className="w-14 h-14 object-contain shrink-0"
              />
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-foreground truncate">{app.name}</p>
                <p className="text-xs text-muted-foreground truncate">Google Play</p>
              </div>
              <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
