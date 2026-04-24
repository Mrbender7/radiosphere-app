import { useState, useEffect, useMemo } from "react";
import { Car, Crown, Lock } from "lucide-react";
import { RadioStation } from "@/types/radio";
import { useFavoritesContext } from "@/contexts/FavoritesContext";
import { useTranslation } from "@/contexts/LanguageContext";
import { usePremium } from "@/contexts/PremiumContext";
import { useToast } from "@/hooks/use-toast";
import { PremiumPaywallModal } from "@/components/PremiumPaywallModal";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface FavoriteEditModalProps {
  station: RadioStation | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function FavoriteEditModal({ station, open, onOpenChange }: FavoriteEditModalProps) {
  const { t } = useTranslation();
  const { collections, updateFavoriteMeta } = useFavoritesContext();
  const { isPremium } = usePremium();
  const { toast } = useToast();

  const [collectionName, setCollectionName] = useState("");
  const [isAndroidAuto, setIsAndroidAuto] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [paywallOpen, setPaywallOpen] = useState(false);

  useEffect(() => {
    if (station && open) {
      setCollectionName(station.collectionName ?? "");
      setIsAndroidAuto(station.isAndroidAuto === true);
      setShowSuggestions(false);
    }
  }, [station, open]);

  const filteredSuggestions = useMemo(() => {
    const q = collectionName.trim().toLowerCase();
    return collections.filter(c => c.toLowerCase() !== q && (q === "" || c.toLowerCase().includes(q)));
  }, [collections, collectionName]);

  const handleSave = () => {
    if (!station) return;
    // Non-premium users can only update Android Auto flag; preserve existing collectionName
    if (isPremium) {
      updateFavoriteMeta(station.id, { collectionName, isAndroidAuto });
    } else {
      updateFavoriteMeta(station.id, { isAndroidAuto });
    }
    toast({ title: t("favorites.saved") });
    onOpenChange(false);
  };

  const blockIfNotPremium = (e: React.SyntheticEvent) => {
    if (!isPremium) {
      e.preventDefault();
      (e.target as HTMLElement)?.blur?.();
      setPaywallOpen(true);
      return true;
    }
    return false;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-base">{t("favorites.editFavorite")}</DialogTitle>
        </DialogHeader>

        {station && (
          <div className="space-y-5 py-2">
            <p className="text-sm text-muted-foreground truncate">{station.name}</p>

            {/* Collection avec auto-complétion */}
            <div className="relative space-y-2">
              <Label htmlFor="collection-input" className="text-sm">
                {t("favorites.collectionName")}
              </Label>
              <Input
                id="collection-input"
                value={collectionName}
                onChange={e => {
                  setCollectionName(e.target.value);
                  setShowSuggestions(true);
                }}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                placeholder={t("favorites.collectionPlaceholder")}
                autoComplete="off"
              />
              {showSuggestions && filteredSuggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1 z-10 max-h-40 overflow-y-auto rounded-md border border-border bg-popover shadow-lg">
                  {filteredSuggestions.map(c => (
                    <button
                      key={c}
                      type="button"
                      onMouseDown={e => {
                        e.preventDefault();
                        setCollectionName(c);
                        setShowSuggestions(false);
                      }}
                      className="block w-full text-left px-3 py-2 text-sm hover:bg-accent transition-colors"
                    >
                      {c}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Toggle Android Auto */}
            <div
              className={cn(
                "flex items-start justify-between gap-3 p-3 rounded-lg border transition-colors",
                isAndroidAuto ? "border-primary/50 bg-primary/5" : "border-border bg-foreground/5"
              )}
            >
              <div className="flex-1 min-w-0">
                <Label htmlFor="android-auto-switch" className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                  <Car className="w-4 h-4 text-primary" />
                  {t("favorites.androidAutoToggle")}
                </Label>
                <p className="text-xs text-muted-foreground mt-1">
                  {t("favorites.androidAutoHint")}
                </p>
              </div>
              <Switch
                id="android-auto-switch"
                checked={isAndroidAuto}
                onCheckedChange={setIsAndroidAuto}
              />
            </div>
          </div>
        )}

        <DialogFooter className="flex-row gap-2 sm:gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)} className="flex-1">
            {t("favorites.cancel")}
          </Button>
          <Button onClick={handleSave} className="flex-1 bg-gradient-to-r from-primary to-accent">
            {t("favorites.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
