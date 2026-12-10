import { useState, useRef, useCallback, useMemo, useEffect } from "react";
import hiroLoveLogo from "@/assets/hiro-love.png";
import radioSphereLogo from "@/assets/new-radio-logo.png";
import { RadioStation } from "@/types/radio";
import { StationCard } from "@/components/StationCard";
import { FavoriteEditModal } from "@/components/FavoriteEditModal";
import { PremiumPaywallModal } from "@/components/PremiumPaywallModal";
import { Heart, ArrowUp, MoreVertical, Car, Lock } from "lucide-react";
import { useTranslation } from "@/contexts/LanguageContext";
import { useFavoritesContext } from "@/contexts/FavoritesContext";
// Premium status is already resolved at app mount via BillingPlugin.queryPurchases() in PremiumProvider
import { usePremium } from "@/contexts/PremiumContext";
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
  const [sortMode, setSortMode] = useState<"name" | "country" | "genre">("name");
  const [activeCollection, setActiveCollection] = useState<CollectionFilter>("all");
  const [editingStation, setEditingStation] = useState<RadioStation | null>(null);
  const [paywallOpen, setPaywallOpen] = useState(false);

  const lastEditedId = useRef<string | null>(null);

  // After the card closes the list stays where it was; if saving moved the station
  // (other collection, other group), bring it back into view.
  useEffect(() => {
    if (editingStation !== null) {
      lastEditedId.current = editingStation.id;
      return;
    }
    const id = lastEditedId.current;
    lastEditedId.current = null;
    const container = scrollContainerRef.current;
    if (!id || !container) return;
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
  }, [editingStation]);

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (el) setShowScrollTop(el.scrollTop > 300);
  }, []);

  const scrollToTop = () => {
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Appliquer le filtre de collection / Android Auto à la liste de base
  const filteredFavorites = useMemo(() => {
    if (activeCollection === "all") return favorites;
    if (activeCollection === "android-auto") return favorites.filter(s => s.isAndroidAuto === true);
    return favorites.filter(s => s.collectionName === activeCollection);
  }, [favorites, activeCollection]);

  const groupedByCountry = useMemo(() => {
    const groups: Record<string, RadioStation[]> = {};
    for (const s of filteredFavorites) {
      const country = s.country || t("favorites.unknownCountry");
      if (!groups[country]) groups[country] = [];
      groups[country].push(s);
    }
    return Object.entries(groups)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([country, stations]) => ({
        country,
        stations: stations.sort((a, b) => a.name.localeCompare(b.name)),
      }));
  }, [filteredFavorites, t]);

  const groupedByGenre = useMemo(() => {
    const groups: Record<string, RadioStation[]> = {};
    for (const s of filteredFavorites) {
      const genre = s.tags[0]?.toLowerCase() || t("favorites.unknownGenre");
      if (!groups[genre]) groups[genre] = [];
      groups[genre].push(s);
    }
    return Object.entries(groups)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([genre, stations]) => ({
        genre: genre.charAt(0).toUpperCase() + genre.slice(1),
        stations: stations.sort((a, b) => a.name.localeCompare(b.name)),
      }));
  }, [filteredFavorites, t]);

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

  return (
    <div className="relative flex-1 flex flex-col overflow-hidden">
      {/* Watermark logo background */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center"
        style={{
          backgroundImage: `url(${radioSphereLogo})`,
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
          <div className="flex gap-2 mb-3">
            <button
              onClick={() => setSortMode("name")}
              className={cn(
                "px-3 py-1.5 text-xs font-semibold rounded-full transition-all",
                sortMode === "name"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-accent"
              )}
            >
              {t("favorites.sortName")}
            </button>
            <button
              onClick={() => setSortMode("country")}
              className={cn(
                "px-3 py-1.5 text-xs font-semibold rounded-full transition-all",
                sortMode === "country"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-accent"
              )}
            >
              {t("favorites.sortCountry")}
            </button>
            <button
              onClick={() => setSortMode("genre")}
              className={cn(
                "px-3 py-1.5 text-xs font-semibold rounded-full transition-all",
                sortMode === "genre"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-accent"
              )}
            >
              {t("favorites.sortGenre")}
            </button>
          </div>

          {/* Pills de filtrage par collection */}
          <div className="flex gap-2 mb-4 overflow-x-auto pb-2 -mx-4 px-4 scrollbar-hide">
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
          </div>
        </>
      )}

      {favorites.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Heart className="w-16 h-16 text-muted-foreground/30 mb-4" />
          <h2 className="text-lg font-semibold text-foreground mb-2">{t("favorites.empty")}</h2>
          <p className="text-sm text-muted-foreground max-w-[250px]">{t("favorites.emptyDesc")}</p>
        </div>
      ) : sortMode === "name" ? (
        <div className="space-y-1">
          {filteredFavorites.map(renderCard)}
        </div>
      ) : sortMode === "country" ? (
        <div className="space-y-4">
          {groupedByCountry.map(({ country, stations }) => (
            <div key={country}>
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-1">{country}</h3>
              <div className="space-y-1">
                {stations.map(renderCard)}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByGenre.map(({ genre, stations }) => (
            <div key={genre}>
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-1">{genre}</h3>
              <div className="space-y-1">
                {stations.map(renderCard)}
              </div>
            </div>
          ))}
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
