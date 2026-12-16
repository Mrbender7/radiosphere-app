import { useState, useRef, useCallback, useMemo, useEffect } from "react";
import hiroLoveLogo from "@/assets/hiro-love.png";
import radioSphereLogo from "@/assets/radio-sphere-transparent.png.asset.json";
import { RadioStation } from "@/types/radio";
import { StationCard } from "@/components/StationCard";
import { FavoriteEditModal } from "@/components/FavoriteEditModal";
import { PremiumPaywallModal } from "@/components/PremiumPaywallModal";
import { HorizontalScrollGlow } from "@/components/HorizontalScrollGlow";
import { Heart, ArrowUp, MoreVertical, Car, Lock, ChevronDown } from "lucide-react";
import { useTranslation } from "@/contexts/LanguageContext";
import { useFavoritesContext } from "@/contexts/FavoritesContext";
// Premium status is already resolved at app mount via BillingPlugin.queryPurchases() in PremiumProvider
import { usePremium } from "@/contexts/PremiumContext";
import { groupFavorites, type FavoriteSortMode } from "@/lib/favoriteGroups";
import { cn } from "@/lib/utils";

interface LibraryPageProps {
  favorites: RadioStation[];
  isFavorite: (id: string) => boolean;
  onToggleFavorite: (station: RadioStation) => void;
}

type CollectionFilter = "all" | "android-auto" | string;

export function LibraryPage({ favorites, isFavorite, onToggleFavorite }: LibraryPageProps) {
  const { t } = useTranslation();
  const { collections } = useFavoritesContext();
  const { isPremium } = usePremium();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const savedScrollPos = useRef<number>(0);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [sortMode, setSortMode] = useState<FavoriteSortMode>("name");
  // null follows the mode default, including favourites loaded after mount.
  const [openGroups, setOpenGroups] = useState<ReadonlySet<string> | null>(null);
  const [activeCollection, setActiveCollection] = useState<CollectionFilter>("all");
  const [editingStation, setEditingStation] = useState<RadioStation | null>(null);
  const [paywallOpen, setPaywallOpen] = useState(false);

  const lastEditedId = useRef<string | null>(null);

  // Appliquer le filtre de collection / Android Auto à la liste de base
  const filteredFavorites = useMemo(() => {
    if (activeCollection === "all") return favorites;
    if (activeCollection === "android-auto") return favorites.filter(s => s.isAndroidAuto === true);
    return favorites.filter(s => s.collectionName === activeCollection);
  }, [favorites, activeCollection]);

  const groupLabels = useMemo(() => ({
    unknownCountry: t("favorites.unknownCountry"),
    unknownGenre: t("favorites.unknownGenre"),
    noCollection: t("favorites.noCollection"),
  }), [t]);

  const favoriteGroups = useMemo(
    () => groupFavorites(filteredFavorites, sortMode, groupLabels),
    [filteredFavorites, sortMode, groupLabels],
  );

  // After the card closes the list stays where it was; if saving moved the station
  // (other collection, other group), open its destination and bring it back into view.
  useEffect(() => {
    if (editingStation !== null) {
      lastEditedId.current = editingStation.id;
      return;
    }
    const id = lastEditedId.current;
    if (!id) return;

    const destination = favoriteGroups.find(group => group.stations.some(station => station.id === id));
    if (!destination) {
      lastEditedId.current = null;
      savedScrollPos.current = 0;
      return;
    }
    if (!(openGroups?.has(destination.key) ?? sortMode === "name")) {
      setOpenGroups(previous => new Set(previous ?? []).add(destination.key));
      return;
    }

    lastEditedId.current = null;
    const container = scrollContainerRef.current;
    if (!container) return;
    requestAnimationFrame(() => {
      if (savedScrollPos.current > 0 && container.scrollTop === 0) container.scrollTop = savedScrollPos.current;
      savedScrollPos.current = 0;
      const row = Array.from(container.querySelectorAll<HTMLElement>("[data-station-row]"))
        .find((el) => el.dataset.stationRow === id);
      if (!row) return;
      const box = container.getBoundingClientRect();
      const r = row.getBoundingClientRect();
      if (r.top < box.top || r.bottom > box.bottom) row.scrollIntoView({ block: "center" });
    });
  }, [editingStation, favoriteGroups, openGroups, sortMode]);

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (el) setShowScrollTop(el.scrollTop > 300);
  }, []);

  const scrollToTop = () => {
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const selectSortMode = (mode: FavoriteSortMode) => {
    if (mode === "collection" && !isPremium) {
      setPaywallOpen(true);
      return;
    }
    if (mode === sortMode) return;
    setOpenGroups(null);
    setSortMode(mode);
  };

  const toggleGroup = (key: string) => {
    setOpenGroups(previous => {
      const next = new Set(previous ?? (sortMode === "name" ? favoriteGroups.map(group => group.key) : []));
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // Wrapper qui ajoute un bouton "menu" pour éditer le favori
  const renderCard = (s: RadioStation) => (
    <div key={s.id} data-station-row={s.id} className="relative group">
      <StationCard station={s} compact isFavorite={isFavorite(s.id)} onToggleFavorite={onToggleFavorite} />
      <button
        onClick={e => {
          e.stopPropagation();
          savedScrollPos.current = scrollContainerRef.current?.scrollTop ?? 0;
          setEditingStation(s);
        }}
        className="absolute right-10 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
        aria-label={t("favorites.editFavorite")}
      >
        <MoreVertical className="w-4 h-4" />
      </button>
      {s.isAndroidAuto && (
        <Car className="tv:hidden w-3.5 h-3.5 text-primary absolute right-[4.5rem] top-1/2 -translate-y-1/2 pointer-events-none" />
      )}
    </div>
  );

  const sortOptions: { id: FavoriteSortMode; label: string; premium?: boolean }[] = [
    { id: "name", label: t("favorites.sortName") },
    { id: "country", label: t("favorites.sortCountry") },
    { id: "genre", label: t("favorites.sortGenre") },
    { id: "collection", label: t("favorites.sortCollection"), premium: true },
  ];

  return (
    <div className="relative flex-1 flex flex-col overflow-hidden">
      {/* Watermark logo background */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center"
        style={{
          backgroundImage: `url(${radioSphereLogo.url})`,
          backgroundRepeat: "no-repeat",
          backgroundPosition: "center 38%",
          backgroundSize: "85% auto",
          opacity: 0.10,
          filter: "grayscale(1) brightness(1.4) contrast(1.2)",
        }}
      />
      <div ref={scrollContainerRef} onScroll={handleScroll} className="relative z-10 flex-1 overflow-y-auto px-4 pb-32">
      <div className="relative flex items-center mt-6 mb-2">
        <img src={hiroLoveLogo} alt="" className="w-12 h-12 object-contain shrink-0" />
        <h1 className="absolute left-1/2 -translate-x-1/2 text-2xl font-heading font-bold bg-gradient-to-r from-[hsl(220,90%,60%)] to-[hsl(280,80%,60%)] bg-clip-text text-transparent whitespace-nowrap flex items-center gap-2">
          {t("favorites.title")}
          {favorites.length > 0 && (
            <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-[hsl(280,80%,60%)] text-white leading-none">{favorites.length}</span>
          )}
        </h1>
      </div>

      {favorites.length > 0 && (
        <>
          <HorizontalScrollGlow className="mb-3 pb-1">
            {sortOptions.map(option => (
              <button
                key={option.id}
                type="button"
                onClick={() => selectSortMode(option.id)}
                className={cn(
                  "px-3 py-1.5 text-xs font-semibold rounded-full transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5",
                  sortMode === option.id
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:bg-accent"
                )}
              >
                {option.label}
                {option.premium && !isPremium && <Lock className="w-3 h-3" aria-hidden="true" />}
              </button>
            ))}
          </HorizontalScrollGlow>

          {/* Pills de filtrage par collection */}
          <HorizontalScrollGlow className="mb-4 pb-2">
            <button
              onClick={() => setActiveCollection("all")}
              className={cn(
                "px-3 py-1.5 text-xs font-semibold rounded-full transition-all whitespace-nowrap flex-shrink-0",
                activeCollection === "all"
                  ? "bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-md"
                  : "bg-foreground/5 text-muted-foreground hover:bg-foreground/10"
              )}
            >
              {t("favorites.filterAll")}
            </button>
            <button
              onClick={() => setActiveCollection("android-auto")}
              className={cn(
                "tv:hidden px-3 py-1.5 text-xs font-semibold rounded-full transition-all whitespace-nowrap flex-shrink-0 flex items-center gap-1.5",
                activeCollection === "android-auto"
                  ? "bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-md"
                  : "bg-foreground/5 text-muted-foreground hover:bg-foreground/10"
              )}
            >
              <Car className="w-3.5 h-3.5" />
              {t("favorites.filterAndroidAuto")}
            </button>
            {collections.map(c => (
              <button
                key={c}
                onClick={() => {
                  if (!isPremium) { setPaywallOpen(true); return; }
                  setActiveCollection(c);
                }}
                className={cn(
                  "px-3 py-1.5 text-xs font-semibold rounded-full transition-all whitespace-nowrap flex-shrink-0 flex items-center gap-1.5",
                  activeCollection === c
                    ? "bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-md"
                    : "bg-foreground/5 text-muted-foreground hover:bg-foreground/10",
                  !isPremium && "opacity-70"
                )}
              >
                {c}
                {!isPremium && <Lock className="w-3 h-3" />}
              </button>
            ))}
          </HorizontalScrollGlow>

          {favoriteGroups.length > 0 && (
            <div className="flex justify-end gap-2 mb-3">
              <button
                type="button"
                onClick={() => setOpenGroups(new Set(favoriteGroups.map(group => group.key)))}
                className="px-3 py-2 rounded-lg text-xs font-semibold text-muted-foreground bg-muted hover:bg-accent hover:text-foreground transition-colors"
              >
                {t("favorites.expandAll")}
              </button>
              <button
                type="button"
                onClick={() => setOpenGroups(new Set())}
                className="px-3 py-2 rounded-lg text-xs font-semibold text-muted-foreground bg-muted hover:bg-accent hover:text-foreground transition-colors"
              >
                {t("favorites.collapseAll")}
              </button>
            </div>
          )}
        </>
      )}

      {favorites.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Heart className="w-16 h-16 text-muted-foreground/30 mb-4" />
          <h2 className="text-lg font-semibold text-foreground mb-2">{t("favorites.empty")}</h2>
          <p className="text-sm text-muted-foreground max-w-[250px]">{t("favorites.emptyDesc")}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {favoriteGroups.map((group, index) => {
            const isOpen = openGroups?.has(group.key) ?? sortMode === "name";
            const contentId = `favorite-group-${sortMode}-${index}`;
            return (
              <section key={group.key}>
                <h3>
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.key)}
                    aria-expanded={isOpen}
                    aria-controls={contentId}
                    aria-label={`${t(isOpen ? "favorites.collapseGroup" : "favorites.expandGroup")} : ${group.title}`}
                    className="w-full min-w-0 flex items-center justify-between gap-3 rounded-lg px-2 py-2 text-sm font-semibold text-muted-foreground uppercase tracking-wider hover:bg-accent hover:text-foreground transition-colors"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <ChevronDown
                        className={cn("w-4 h-4 shrink-0 transition-transform", isOpen && "rotate-180")}
                        aria-hidden="true"
                      />
                      <span className="truncate">{group.title}</span>
                    </span>
                    <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs leading-none">
                      {group.stations.length}
                    </span>
                  </button>
                </h3>
                {isOpen && (
                  <div id={contentId} className="space-y-1 pt-1">
                    {group.stations.map(renderCard)}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      <button
        onClick={scrollToTop}
        className={cn(
          "tv:hidden fixed bottom-48 right-4 z-50 w-10 h-10 rounded-full bg-primary/70 backdrop-blur-sm text-primary-foreground shadow-lg flex items-center justify-center transition-all duration-300",
          showScrollTop ? "opacity-100 scale-100" : "opacity-0 scale-75 pointer-events-none"
        )}
        aria-label="Scroll to top"
      >
        <ArrowUp className="w-5 h-5" />
      </button>

      <FavoriteEditModal
        station={editingStation}
        open={editingStation !== null}
        onOpenChange={open => { if (!open) setEditingStation(null); }}
      />
      <PremiumPaywallModal open={paywallOpen} onOpenChange={setPaywallOpen} />
      </div>
    </div>
  );
}
