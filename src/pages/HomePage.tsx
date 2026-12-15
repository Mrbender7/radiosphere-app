import { useState, useRef, useCallback } from "react";
import { RadioStation } from "@/types/radio";
import { StationCard } from "@/components/StationCard";
import { ScrollableRow } from "@/components/ScrollableRow";
import { useTranslation } from "@/contexts/LanguageContext";
import { useTheme } from "@/contexts/ThemeContext";
import { cn } from "@/lib/utils";
import { useTvMode } from "@/hooks/useTvMode";
import { useWeeklyDiscoveries } from "@/hooks/useWeeklyDiscoveries";
import { Heart, Sparkles, RefreshCw, ChevronRight, ArrowUp } from "lucide-react";
import { GenreAnimation } from "@/components/GenreAnimations";
import { CastButton } from "@/components/CastButton";
import { NearbyPopularSection } from "@/components/NearbyPopularSection";
import radioSphereLogo from "@/assets/radio-sphere-transparent.png.asset.json";
import hiroLogo from "@/assets/hiro.png";

const GENRES = ["60s", "70s", "80s", "90s", "ambient", "blues", "chillout", "classical", "country", "electronic", "funk", "hiphop", "jazz", "latin", "metal", "news", "pop", "r&b", "reggae", "rock", "soul", "techno", "trance", "world"];

interface HomePageProps {
  recent: RadioStation[];
  favorites: RadioStation[];
  isFavorite: (id: string) => boolean;
  onToggleFavorite: (station: RadioStation) => void;
  onGenreClick: (genre: string) => void;
}

export function HomePage({ recent, favorites, isFavorite, onToggleFavorite, onGenreClick }: HomePageProps) {
  const { t } = useTranslation();
  const { premiumTheme } = useTheme();
  const { discoveries, refresh, isRefreshing } = useWeeklyDiscoveries(favorites);
  const [favLimit, setFavLimit] = useState(10);
  const visibleFavs = favorites.slice(0, favLimit);
  const hasMoreFavs = favorites.length > favLimit;
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (el) setShowScrollTop(el.scrollTop > 300);
  }, []);

  const scrollToTop = () => {
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden relative">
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
      >
        {premiumTheme && (
          <div
            className="absolute inset-0"
            style={{
              background: "radial-gradient(ellipse 75% 55% at 50% 38%, hsla(268, 80%, 62%, 0.18) 0%, hsla(268, 80%, 62%, 0.06) 45%, transparent 70%)",
              mixBlendMode: "screen",
            }}
          />
        )}
      </div>
      <div className="relative z-10 bg-background/0 px-4 pt-6 pb-4">
        <div className="relative flex items-center">
          <img src={hiroLogo} alt="Radio Sphere" className="w-12 h-12 object-contain shrink-0" />
          <h1 className="absolute left-1/2 -translate-x-1/2 text-2xl font-heading font-bold bg-gradient-to-r from-[hsl(220,90%,60%)] to-[hsl(280,80%,60%)] bg-clip-text text-transparent whitespace-nowrap">Radio Sphere</h1>
          <div className="ml-auto tv:hidden">
            <CastButton />
          </div>
        </div>
      </div>


      <div ref={scrollContainerRef} onScroll={handleScroll} className="relative z-10 flex-1 overflow-y-auto px-4 pb-4">


      {recent.length > 0 && (
        <section className="mb-3">
          <h2 className="text-lg font-heading font-semibold mb-2 bg-gradient-to-r from-[hsl(220,90%,60%)] to-[hsl(280,80%,60%)] bg-clip-text text-transparent">{t("home.recentlyPlayed")}</h2>
          <ScrollableRow>
            {recent.slice(0, 10).map(s => (
              <StationCard key={s.id} station={s} isFavorite={isFavorite(s.id)} onToggleFavorite={onToggleFavorite} />
            ))}
          </ScrollableRow>
        </section>
      )}

      {/* Popular near you — auto-hides once user has 3+ favorites */}
      <NearbyPopularSection
        enabled={favorites.length < 3}
        isFavorite={isFavorite}
        onToggleFavorite={onToggleFavorite}
      />

      {/* Favorites section */}
      <section className="mb-3">
        <h2 className="text-lg font-heading font-semibold mb-2 bg-gradient-to-r from-[hsl(220,90%,60%)] to-[hsl(280,80%,60%)] bg-clip-text text-transparent flex items-center gap-2">
          <Heart className="w-4 h-4 text-[hsl(280,80%,60%)]" />
          {t("home.yourFavorites")}
          {favorites.length > 0 && (
            <span className="ml-1 px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-[hsl(280,80%,60%)] text-white leading-none">{favorites.length}</span>
          )}
        </h2>
        {favorites.length > 0 ? (
          <ScrollableRow>
            {visibleFavs.map(s => (
              <StationCard key={s.id} station={s} isFavorite={true} onToggleFavorite={onToggleFavorite} />
            ))}
            {hasMoreFavs && (
              <button
                onClick={() => setFavLimit(prev => prev + 10)}
                className="flex flex-col items-center justify-center w-28 flex-shrink-0 p-3 rounded-xl hover:bg-accent transition-colors gap-1"
              >
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[hsl(220,90%,60%)] to-[hsl(280,80%,60%)] flex items-center justify-center shadow-lg">
                  <ChevronRight className="w-5 h-5 text-white rtl-flip" />
                </div>
                <span className="text-xs font-semibold bg-gradient-to-r from-[hsl(220,90%,60%)] to-[hsl(280,80%,60%)] bg-clip-text text-transparent">
                  +{Math.min(10, favorites.length - favLimit)}
                </span>
              </button>
            )}
          </ScrollableRow>
        ) : (
          <p className="text-sm text-muted-foreground">{t("home.noFavorites")}</p>
        )}
      </section>

      {/* Weekly discoveries */}
      {discoveries.length > 0 && (
        <section className="mb-3">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-lg font-heading font-semibold bg-gradient-to-r from-[hsl(280,80%,60%)] to-[hsl(340,80%,60%)] bg-clip-text text-transparent flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              {t("home.weeklyDiscoveries")}
            </h2>
            <button
              onClick={refresh}
              disabled={isRefreshing}
              className="p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-accent transition-colors disabled:opacity-50"
              aria-label="Rafraîchir"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`} />
            </button>
          </div>
          <ScrollableRow>
            {discoveries.map(s => (
              <StationCard key={s.id} station={s} isFavorite={isFavorite(s.id)} onToggleFavorite={onToggleFavorite} />
            ))}
          </ScrollableRow>
        </section>
      )}

      <section className="mb-3">
        <h2 className="text-lg font-heading font-semibold mb-2 bg-gradient-to-r from-[hsl(220,90%,60%)] to-[hsl(280,80%,60%)] bg-clip-text text-transparent">{t("home.exploreByGenre")}</h2>
        <div className="grid grid-cols-2 tv:grid-cols-4 gap-3">
          {GENRES.map(genre => (
            <GenreCard key={genre} genre={genre} onClick={() => onGenreClick(genre)} t={t} />
          ))}
        </div>
      </section>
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
      </div>
    </div>
  );
}

const GENRE_COLORS: Record<string, string> = {
  "60s": "from-yellow-700 to-orange-400",
  "70s": "from-amber-800 to-orange-500",
  "80s": "from-fuchsia-700 to-pink-400",
  "90s": "from-cyan-700 to-teal-400",
  ambient: "from-indigo-800 to-blue-400",
  blues: "from-blue-900 to-indigo-500",
  chillout: "from-sky-700 to-cyan-400",
  classical: "from-blue-800 to-cyan-500",
  country: "from-yellow-800 to-amber-500",
  electronic: "from-violet-700 to-purple-400",
  funk: "from-orange-600 to-yellow-400",
  hiphop: "from-emerald-700 to-teal-400",
  jazz: "from-amber-700 to-yellow-500",
  latin: "from-red-600 to-yellow-500",
  metal: "from-gray-800 to-zinc-500",
  news: "from-slate-700 to-gray-400",
  pop: "from-pink-600 to-rose-400",
  "r&b": "from-rose-700 to-pink-500",
  reggae: "from-green-700 to-yellow-500",
  rock: "from-red-700 to-orange-500",
  soul: "from-orange-700 to-amber-400",
  techno: "from-purple-800 to-fuchsia-500",
  trance: "from-indigo-700 to-violet-400",
  world: "from-teal-700 to-emerald-400",
};

const GENRE_GLOW: Record<string, { color: string; accent: string }> = {
  "60s": { color: "bg-amber-500", accent: "bg-amber-400" },
  "70s": { color: "bg-orange-500", accent: "bg-orange-400" },
  "80s": { color: "bg-fuchsia-500", accent: "bg-fuchsia-400" },
  "90s": { color: "bg-cyan-500", accent: "bg-cyan-400" },
  ambient: { color: "bg-indigo-500", accent: "bg-indigo-400" },
  blues: { color: "bg-blue-600", accent: "bg-blue-400" },
  chillout: { color: "bg-sky-500", accent: "bg-sky-400" },
  classical: { color: "bg-blue-500", accent: "bg-blue-400" },
  country: { color: "bg-amber-500", accent: "bg-amber-400" },
  electronic: { color: "bg-violet-500", accent: "bg-violet-400" },
  funk: { color: "bg-yellow-500", accent: "bg-yellow-400" },
  hiphop: { color: "bg-emerald-500", accent: "bg-emerald-400" },
  jazz: { color: "bg-amber-500", accent: "bg-amber-400" },
  latin: { color: "bg-red-500", accent: "bg-red-400" },
  metal: { color: "bg-gray-500", accent: "bg-gray-400" },
  news: { color: "bg-slate-500", accent: "bg-slate-400" },
  pop: { color: "bg-pink-500", accent: "bg-pink-400" },
  "r&b": { color: "bg-rose-500", accent: "bg-rose-400" },
  reggae: { color: "bg-green-500", accent: "bg-green-400" },
  rock: { color: "bg-red-500", accent: "bg-red-400" },
  soul: { color: "bg-orange-500", accent: "bg-orange-400" },
  techno: { color: "bg-purple-500", accent: "bg-purple-400" },
  trance: { color: "bg-indigo-500", accent: "bg-indigo-400" },
  world: { color: "bg-teal-500", accent: "bg-teal-400" },
};

const GLOW_POSITIONS = [
  "-top-1/2 -left-1/2",
  "-bottom-1/2 -right-1/2",
  "top-0 right-0",
  "-bottom-1/4 -left-1/4",
];

function GenreCard({ genre, onClick, t }: { genre: string; onClick: () => void; t: (key: string) => string }) {
  const { premiumTheme } = useTheme();
  const tv = useTvMode();
  const glow = GENRE_GLOW[genre] || { color: "bg-gray-500", accent: "bg-gray-400" };
  const positionIndex = GENRES.indexOf(genre) % GLOW_POSITIONS.length;
  const positionClass = GLOW_POSITIONS[positionIndex];

  return (
    <div
      className={cn(
        "rounded-xl p-4 h-20 flex items-end cursor-pointer active:scale-95 transition-all",
        "shadow-lg border-t border-white/10 relative overflow-hidden group",
        !premiumTheme && [
          "bg-gradient-to-br",
          GENRE_COLORS[genre] || "from-gray-700 to-gray-500",
        ],
        premiumTheme && [
          "bg-zinc-950 border-white/15",
        ]
      )}
      onClick={onClick}
      {...(tv ? { role: "button", tabIndex: 0 } : {})}
    >
      {premiumTheme && (
        <>
          {/* Obsidian base layer */}
          <div className="absolute inset-0 bg-gradient-to-br from-zinc-900 to-black" />
          {/* Aurora glow */}
          <div
            className={cn(
              "absolute w-full h-full rounded-full blur-[40px] opacity-40 transition-all duration-700 group-hover:opacity-60",
              glow.color,
              positionClass
            )}
          />
          {/* Gloss overlay */}
          <div className="absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-transparent" />
          {/* Shine sweep on hover */}
          <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-in-out bg-gradient-to-r from-transparent via-white/20 to-transparent" />
        </>
      )}
      <GenreAnimation genre={genre} />
      <div className="relative z-10 flex flex-col items-start">
        <span className="text-sm font-heading font-bold text-white capitalize drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]">{t("genre." + genre)}</span>
        {premiumTheme && (
          <div className={cn("h-1 w-8 rounded-full mt-1.5 shadow-[0_0_10px_rgba(255,255,255,0.35)]", glow.accent)} />
        )}
      </div>
    </div>
  );
}
