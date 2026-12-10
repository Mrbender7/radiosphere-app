import { useEffect, useState } from "react";
import { findPodcastForStation, getCachedMatch, type PodcastMatch } from "@/lib/podcastDiscovery";
import { useTvMode } from "@/hooks/useTvMode";

/** Replay / podcast found for this station, searched only while `active`. Never on TV. */
export function usePodcastMatch(
  station: { id: string; name: string; countryCode?: string } | null | undefined,
  active = true,
): PodcastMatch | null {
  const tv = useTvMode();
  const id = station?.id;
  const [found, setFound] = useState<{ id: string; match: PodcastMatch | null } | null>(null);

  useEffect(() => {
    if (!station || !active || tv) return;
    const cached = getCachedMatch(station.id, Date.now());
    if (cached !== undefined) {
      setFound({ id: station.id, match: cached });
      return;
    }
    let cancelled = false;
    findPodcastForStation(station).then((match) => {
      if (!cancelled) setFound({ id: station.id, match });
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, active, tv]);

  if (tv || !active || !id || found?.id !== id) return null;
  return found.match;
}
