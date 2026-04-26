import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { radioBrowserProvider } from "@/services/RadioService";
import { detectUserCountry } from "@/utils/geoLocation";

/**
 * Loads the user's country (via IP) and fetches the most-clicked stations
 * for that country. Returns up to 30 stations so a language filter can
 * still produce 10 useful results.
 */
export function useNearbyPopular(enabled: boolean) {
  const [geo, setGeo] = useState<{ country: string; countryCode: string } | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);

  useEffect(() => {
    if (!enabled || geo) return;
    let cancelled = false;
    setGeoLoading(true);
    detectUserCountry()
      .then(result => {
        if (!cancelled) setGeo(result);
      })
      .finally(() => {
        if (!cancelled) setGeoLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, geo]);

  const query = useQuery({
    queryKey: ["nearby-popular", geo?.country],
    queryFn: () =>
      radioBrowserProvider.searchStations({
        country: geo!.country,
        order: "clickcount",
        reverse: "true",
        limit: 30,
      }),
    enabled: enabled && !!geo?.country,
    staleTime: 60 * 60 * 1000, // 1 hour
    gcTime: 24 * 60 * 60 * 1000,
  });

  return {
    country: geo?.country ?? null,
    countryCode: geo?.countryCode ?? null,
    stations: query.data ?? [],
    isLoading: geoLoading || query.isLoading,
  };
}
