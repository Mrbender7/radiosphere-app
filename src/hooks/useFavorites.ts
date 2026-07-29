import { useState, useCallback, useEffect } from "react";
import { RadioStation } from "@/types/radio";
import { pruneBlockedFavorites } from "@/services/contentFilter";

const FAVORITES_KEY = "radioflow_favorites";
const RECENT_KEY = "radioflow_recent";

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

/** Load a stored station list and silently drop any blocked entries. */
function loadStationsSanitized(key: string): RadioStation[] {
  const raw = loadFromStorage<RadioStation[]>(key, []);
  const cleaned = pruneBlockedFavorites(raw);
  if (cleaned.length !== raw.length) {
    try {
      localStorage.setItem(key, JSON.stringify(cleaned));
    } catch { /* ignore */ }
  }
  return cleaned;
}

export function useFavorites() {
  const [favorites, setFavorites] = useState<RadioStation[]>(() =>
    loadFromStorage<RadioStation[]>(FAVORITES_KEY, []).sort((a, b) => a.name.localeCompare(b.name))
  );

  useEffect(() => {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
  }, [favorites]);

  const toggleFavorite = useCallback((station: RadioStation) => {
    setFavorites(prev => {
      const exists = prev.some(s => s.id === station.id);
      const next = exists ? prev.filter(s => s.id !== station.id) : [...prev, station];
      return next.sort((a, b) => a.name.localeCompare(b.name));
    });
  }, []);

  const isFavorite = useCallback((id: string) => favorites.some(s => s.id === id), [favorites]);

  const updateFavoriteMeta = useCallback(
    (id: string, meta: { collectionName?: string; isAndroidAuto?: boolean }) => {
      setFavorites(prev =>
        prev.map(s => {
          if (s.id !== id) return s;
          const updated = { ...s };
          if (meta.collectionName !== undefined) {
            const trimmed = meta.collectionName.trim();
            if (trimmed) updated.collectionName = trimmed;
            else delete updated.collectionName;
          }
          if (meta.isAndroidAuto !== undefined) {
            updated.isAndroidAuto = meta.isAndroidAuto;
          }
          return updated;
        })
      );
    },
    []
  );

  const importFavorites = useCallback((stations: RadioStation[]) => {
    let addedCount = 0;
    setFavorites(prev => {
      const existingUrls = new Map(prev.map(s => [s.streamUrl, s]));
      const newStations: RadioStation[] = [];
      for (const s of stations) {
        const existing = existingUrls.get(s.streamUrl);
        if (existing) {
          // Update metadata if the incoming station has richer data (e.g. logo)
          if (s.logo && !existing.logo) {
            // Préserver collectionName et isAndroidAuto déjà définis localement
            existingUrls.set(s.streamUrl, {
              ...existing,
              ...s,
              id: s.id || existing.id,
              collectionName: existing.collectionName ?? s.collectionName,
              isAndroidAuto: existing.isAndroidAuto ?? s.isAndroidAuto,
            });
          }
        } else {
          newStations.push(s);
          addedCount++;
        }
      }
      const updated = Array.from(existingUrls.values());
      return [...updated, ...newStations].sort((a, b) => a.name.localeCompare(b.name));
    });
    return addedCount;
  }, []);

  return { favorites, toggleFavorite, isFavorite, importFavorites, updateFavoriteMeta };
}

export function useRecentStations() {
  const [recent, setRecent] = useState<RadioStation[]>(() => loadFromStorage(RECENT_KEY, []));

  useEffect(() => {
    localStorage.setItem(RECENT_KEY, JSON.stringify(recent));
  }, [recent]);

  const addRecent = useCallback((station: RadioStation) => {
    setRecent(prev => {
      const filtered = prev.filter(s => s.id !== station.id);
      return [station, ...filtered].slice(0, 20);
    });
  }, []);

  return { recent, addRecent };
}
