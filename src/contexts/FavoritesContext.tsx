import { createContext, useContext, ReactNode, useEffect, useMemo, useRef } from "react";
import { useFavorites, useRecentStations } from "@/hooks/useFavorites";
import { RadioStation } from "@/types/radio";
import { syncFavoritesToNative, syncRecentsToNative, syncAllFavoritesToNative } from "@/plugins/RadioAutoPlugin";
import { registerNativeMediaQueueProvider } from "@/lib/nativeMediaQueue";

interface FavoritesContextType {
  favorites: RadioStation[];
  toggleFavorite: (station: RadioStation) => void;
  isFavorite: (id: string) => boolean;
  importFavorites: (stations: RadioStation[]) => number;
  updateFavoriteMeta: (
    id: string,
    meta: { collectionName?: string; isAndroidAuto?: boolean }
  ) => void;
  collections: string[];
  recent: RadioStation[];
  addRecent: (station: RadioStation) => void;
}

const FavoritesContext = createContext<FavoritesContextType | null>(null);

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { favorites, toggleFavorite, isFavorite, importFavorites, updateFavoriteMeta } = useFavorites();
  const { recent, addRecent } = useRecentStations();

  // Liste dédupliquée et triée des collections existantes
  const collections = useMemo(() => {
    const set = new Set<string>();
    for (const s of favorites) {
      const name = s.collectionName?.trim();
      if (name) set.add(name);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [favorites]);

  // CRITIQUE: ne synchroniser au plugin natif Android Auto QUE les stations
  // explicitement marquées par l'utilisateur (isAndroidAuto === true).
  const autoFavoritesRef = useRef<RadioStation[]>([]);
  useEffect(() => {
    const autoStations = favorites.filter(s => s.isAndroidAuto === true);
    autoFavoritesRef.current = autoStations;
    syncFavoritesToNative(autoStations);
    // v1.4.x: Also sync the full favorites list for the native Skip queue
    // (steering wheel Next/Prev should zap through ALL favorites, not just AA-flagged).
    syncAllFavoritesToNative(favorites);
  }, [favorites]);

  // v1.3.5: Expose the Android-Auto-flagged favorites as the queue used by the
  // native notification's Next/Previous buttons (mirror mode).
  useEffect(() => {
    registerNativeMediaQueueProvider(() => autoFavoritesRef.current);
  }, []);

  // Sync recents to native Android Auto SharedPreferences
  useEffect(() => {
    syncRecentsToNative(recent);
  }, [recent]);

  return (
    <FavoritesContext.Provider
      value={{
        favorites,
        toggleFavorite,
        isFavorite,
        importFavorites,
        updateFavoriteMeta,
        collections,
        recent,
        addRecent,
      }}
    >
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavoritesContext() {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error("useFavoritesContext must be used within FavoritesProvider");
  return ctx;
}
