import { useEffect, useState } from "react";
import type { Language } from "@/i18n/translations";
import { fetchStationCount } from "@/services/RadioService";

export const STATION_COUNT_STORAGE_KEY = "radiosphere_station_count";
export const STATION_COUNT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const FALLBACK_STATION_COUNT = 80_000;

interface CachedStationCount {
  count: number;
  updatedAt: number;
}

export function readCachedStationCount(now = Date.now()): { count: number; fresh: boolean } | null {
  try {
    const raw = localStorage.getItem(STATION_COUNT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedStationCount>;
    if (typeof parsed.count !== "number" || !Number.isFinite(parsed.count) || parsed.count <= 0) {
      return null;
    }
    const updatedAt = typeof parsed.updatedAt === "number" ? parsed.updatedAt : 0;
    return {
      count: Math.round(parsed.count),
      fresh: now - updatedAt >= 0 && now - updatedAt < STATION_COUNT_TTL_MS,
    };
  } catch {
    return null;
  }
}

export function writeCachedStationCount(count: number, now = Date.now()): void {
  if (!Number.isFinite(count) || count <= 0) return;
  try {
    const payload: CachedStationCount = { count: Math.round(count), updatedAt: now };
    localStorage.setItem(STATION_COUNT_STORAGE_KEY, JSON.stringify(payload));
  } catch {}
}

export function formatStationCount(count: number | null, lang: Language): string {
  const locale = lang === "ar" ? "ar-u-nu-latn" : lang;
  const fmt = new Intl.NumberFormat(locale);
  if (typeof count === "number" && Number.isFinite(count) && count > 0) {
    return fmt.format(Math.round(count));
  }
  return `${fmt.format(FALLBACK_STATION_COUNT)}+`;
}

let inflightFetch: Promise<number | null> | null = null;

function refreshStationCount(): Promise<number | null> {
  if (!inflightFetch) {
    inflightFetch = fetchStationCount()
      .then((live) => {
        if (live !== null) writeCachedStationCount(live);
        return live;
      })
      .finally(() => {
        inflightFetch = null;
      });
  }
  return inflightFetch;
}

export function useStationCount(): number | null {
  const [count, setCount] = useState<number | null>(() => readCachedStationCount()?.count ?? null);

  useEffect(() => {
    const cached = readCachedStationCount();
    if (cached?.fresh) {
      setCount(cached.count);
      return;
    }
    let cancelled = false;
    refreshStationCount().then((live) => {
      if (!cancelled && live !== null) setCount(live);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return count;
}