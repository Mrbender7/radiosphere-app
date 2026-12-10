import { Podcast } from "lucide-react";
import { useTranslation } from "@/contexts/LanguageContext";
import { openPodcastSphere } from "@/plugins/RadioAutoPlugin";
import type { PodcastMatch } from "@/lib/podcastDiscovery";
import podcastSphereLogo from "@/assets/podcastsphere-logo.png";

/** Card under the favourite's settings: a replay / podcast exists, open it in Podcast Sphere. */
export function PodcastSphereCard({ match }: { match: PodcastMatch }) {
  const { t } = useTranslation();
  return (
    <div data-testid="podcast-sphere-card" className="tv:hidden min-w-0 p-3 rounded-lg border border-primary/40 bg-primary/5 space-y-3">
      <div className="flex items-center gap-3 min-w-0">
        <img
          src={match.artwork || podcastSphereLogo}
          alt=""
          className="w-12 h-12 rounded-lg object-cover shrink-0"
          onError={(e) => { (e.target as HTMLImageElement).src = podcastSphereLogo; }}
        />
        <div className="flex-1 min-w-0">
          <p className="text-xs text-muted-foreground">{t("podcast.available")}</p>
          <p className="text-sm font-medium text-foreground truncate">{match.title}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => openPodcastSphere(match)}
        className="w-full flex items-center justify-center gap-2 h-10 rounded-md text-sm font-semibold text-white bg-gradient-to-r from-[hsl(220,90%,60%)] to-[hsl(280,80%,60%)] hover:opacity-90 transition-opacity"
      >
        <Podcast className="w-4 h-4" />
        {t("podcast.listen")}
      </button>
    </div>
  );
}

/** Round header button of the full player, same look as its neighbours. */
export function PodcastSphereButton({ match }: { match: PodcastMatch }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      data-testid="podcast-sphere-button"
      onClick={() => openPodcastSphere(match)}
      aria-label={t("podcast.available")}
      title={t("podcast.available")}
      className="tv:hidden w-9 h-9 rounded-full bg-gradient-to-r from-[hsl(220,90%,60%)] to-[hsl(280,80%,60%)] flex items-center justify-center text-white shadow-md shadow-primary/30 hover:opacity-90 transition-opacity"
    >
      <Podcast className="w-4 h-4" />
    </button>
  );
}
