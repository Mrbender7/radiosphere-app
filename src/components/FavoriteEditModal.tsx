import { useState, useEffect, useRef } from "react";
import { Car, Crown, Lock, FolderOpen, Check } from "lucide-react";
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
import { usePodcastMatch } from "@/hooks/usePodcastMatch";
import { useTvMode } from "@/hooks/useTvMode";
import { PodcastSphereCard } from "@/components/PodcastSphereLink";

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
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [collectionsOpen, setCollectionsOpen] = useState(false);
  const tv = useTvMode();
  const dialogRef = useRef<HTMLDivElement>(null);
  const podcast = usePodcastMatch(station, open);

  useEffect(() => {
    if (station && open) {
      setCollectionName(station.collectionName ?? "");
      setIsAndroidAuto(station.isAndroidAuto === true);
    }
  }, [station, open]);

  const handleSave = () => {
    if (!station) return;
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
      <DialogContent
        ref={dialogRef}
        className="max-w-sm"
        // Focus the card, not an editable field: Android must wait for a deliberate tap.
        // Leave TV autofocus unchanged for remote navigation.
        onOpenAutoFocus={(e) => {
          if (!tv) {
            e.preventDefault();
            dialogRef.current?.focus({ preventScroll: true });
          }
        }}
        // The list behind must not move when the card closes.
        onCloseAutoFocus={(e) => { if (!tv) e.preventDefault(); }}
      >
        <DialogHeader>
          <DialogTitle className="text-base">{t("favorites.editFavorite")}</DialogTitle>
        </DialogHeader>

        {station && (
          <div className="space-y-5 py-2 min-w-0">
            <p className="text-sm text-muted-foreground truncate">{station.name}</p>

            {/* Collection (Premium) */}
            <div className={cn("space-y-2", !isPremium && "opacity-60")}>
              <Label htmlFor="collection-input" className="text-sm flex items-center gap-1.5">
                {t("favorites.collectionName")}
                {!isPremium && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-primary/15 text-primary text-[10px] font-semibold uppercase tracking-wide">
                    <Crown className="w-3 h-3" />
                    {t("favorites.premiumBadge")}
                  </span>
                )}
              </Label>
              <div className="relative">
                <Input
                  id="collection-input"
                  value={collectionName}
                  readOnly={!isPremium}
                  onChange={e => {
                    if (!isPremium) return;
                    setCollectionName(e.target.value);
                  }}
                  onFocus={(e) => { blockIfNotPremium(e); }}
                  onMouseDown={(e) => { if (!isPremium) { e.preventDefault(); setPaywallOpen(true); } }}
                  placeholder={t("favorites.collectionPlaceholder")}
                  autoComplete="off"
                  className={!isPremium ? "cursor-pointer pr-9" : ""}
                />
                {!isPremium && (
                  <Lock className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                )}
              </div>
            </div>

            {/* Toggle Android Auto */}
            <div
              className={cn(
                "tv:hidden flex items-start justify-between gap-3 p-3 rounded-lg border transition-colors",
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

            {/* Replay / podcast de cette station dans Podcast Sphere — seulement s'il existe */}
            {podcast && <PodcastSphereCard match={podcast} />}

            {/* Bouton "Choisir une collection" si au moins une existe */}
            {isPremium && collections.length > 0 && (
              <Button
                type="button"
                variant="outline"
                className="w-full justify-start gap-2"
                onClick={() => setCollectionsOpen(true)}
              >
                <FolderOpen className="w-4 h-4 text-primary" />
                {t("favorites.chooseCollection")}
              </Button>
            )}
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

      {/* Modale de sélection de collection */}
      <Dialog open={collectionsOpen} onOpenChange={setCollectionsOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-primary" />
              {t("favorites.collectionsModalTitle")}
            </DialogTitle>
          </DialogHeader>
          <div className="max-h-[50vh] overflow-y-auto space-y-1 py-1">
            {collections.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                {t("favorites.noCollections")}
              </p>
            ) : (
              collections.map(c => {
                const selected = c === collectionName;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      setCollectionName(c);
                      setCollectionsOpen(false);
                    }}
                    className={cn(
                      "w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-md text-sm text-left transition-colors",
                      selected
                        ? "bg-primary/15 text-primary font-medium"
                        : "hover:bg-accent text-foreground"
                    )}
                  >
                    <span className="truncate">{c}</span>
                    {selected && <Check className="w-4 h-4 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>

      <PremiumPaywallModal open={paywallOpen} onOpenChange={setPaywallOpen} />
    </Dialog>
  );
}
