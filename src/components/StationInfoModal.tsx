import { useQuery } from "@tanstack/react-query";
import { Info, Radio, Activity, Globe, X, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useTranslation } from "@/contexts/LanguageContext";
import { fetchStationDetails } from "@/services/RadioService";
import { stationPlaceholder } from "@/lib/stationArtwork";
import { useTvMode } from "@/hooks/useTvMode";
import type { RadioStation } from "@/types/radio";

const groups = [
  { title: "overview", icon: Globe, keys: ["name", "country", "countrycode", "state", "iso_3166_2", "language", "languagecodes", "tags", "homepage"] },
  { title: "audio", icon: Radio, keys: ["codec", "bitrate", "hls", "lastcheckok", "ssl_error", "has_extended_info"] },
  { title: "activity", icon: Activity, keys: ["votes", "local_votes", "clickcount", "clicktrend", "clicktimestamp", "lastchangetime", "lastchecktime", "lastcheckoktime", "lastlocalchecktime"] },
];
const labels: Record<string, [string, string]> = {
  name: ["Nom", "Name"], country: ["Pays", "Country"], countrycode: ["Code pays", "Country code"], state: ["Région", "Region"], iso_3166_2: ["Code région", "Region code"], language: ["Langues", "Languages"], languagecodes: ["Codes langues", "Language codes"], tags: ["Genres", "Genres"], homepage: ["Site officiel", "Official website"], codec: ["Format audio", "Audio format"], bitrate: ["Débit", "Bitrate"], hls: ["Flux HLS", "HLS stream"], lastcheckok: ["Dernier contrôle réussi", "Last check successful"], ssl_error: ["Erreur SSL", "SSL error"], has_extended_info: ["Informations étendues", "Extended information"], votes: ["Votes", "Votes"], local_votes: ["Votes locaux", "Local votes"], clickcount: ["Clics", "Clicks"], clicktrend: ["Tendance des clics", "Click trend"], clicktimestamp: ["Dernier clic", "Last click"], lastchangetime: ["Dernière modification", "Last update"], lastchecktime: ["Dernier contrôle", "Last check"], lastcheckoktime: ["Dernier contrôle réussi le", "Last successful check at"], lastlocalchecktime: ["Dernier contrôle local", "Last local check"], url: ["Adresse du flux", "Stream URL"], url_resolved: ["Adresse du flux résolue", "Resolved stream URL"], favicon: ["Adresse du logo", "Logo URL"], geo_lat: ["Latitude", "Latitude"], geo_long: ["Longitude", "Longitude"], geo_distance: ["Distance", "Distance"], stationuuid: ["Identifiant station", "Station ID"], changeuuid: ["Identifiant modification", "Change ID"], serveruuid: ["Identifiant serveur", "Server ID"],
};

export function StationInfoModal({ station, open, onClose }: { station: RadioStation; open: boolean; onClose: () => void }) {
  const { t, language } = useTranslation();
  const tv = useTvMode();
  const query = useQuery({ queryKey: ["station-details", station.id], queryFn: ({ signal }) => fetchStationDetails(station.id, signal), enabled: open, staleTime: 5 * 60_000, retry: false });
  const fallback = { name: station.name, country: station.country, countrycode: station.countryCode, language: station.language, tags: station.tags.join(", "), homepage: station.homepage, codec: station.codec, bitrate: station.bitrate, votes: station.votes, url_resolved: station.streamUrl, stationuuid: station.id };
  const record: Record<string, unknown> = query.data ?? fallback;
  const used = new Set(groups.flatMap(group => group.keys));
  const sections = [...groups, { title: "technical", icon: Info, keys: Object.keys(record).filter(key => !used.has(key)) }];
  const valueText = (key: string, value: unknown): string => {
    if (value === null || value === undefined || value === "") return t("stationInfo.missing");
    if (typeof value === "boolean" || ["hls", "lastcheckok", "ssl_error"].includes(key)) return t(value ? "stationInfo.yes" : "stationInfo.no");
    if (key === "bitrate") return Number(value) > 0 ? `${value} kbps` : t("stationInfo.missing");
    return typeof value === "object" ? JSON.stringify(value) : String(value);
  };
  return (
    <Dialog open={open} onOpenChange={value => { if (!value) onClose(); }}>
      <DialogContent className="station-info-panel z-[60] w-[calc(100%-2rem)] max-w-lg rounded-3xl sm:rounded-3xl p-0 gap-0 overflow-hidden [&>button]:hidden">
        <div className="p-5 border-b border-border flex gap-3 items-center">
          <img src={station.logo || stationPlaceholder} alt="" className="w-12 h-12 rounded-xl object-cover bg-secondary" onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = stationPlaceholder; }} />
          <div className="min-w-0 flex-1">
            <DialogTitle className="font-heading text-primary text-base">{t("stationInfo.title")}</DialogTitle>
            <p className="font-semibold text-foreground truncate">{station.name}</p>
            <DialogDescription className="text-xs mt-1">{t("stationInfo.source")}</DialogDescription>
          </div>
          <button onClick={onClose} data-tv-close aria-label={t("common.close")} className="w-9 h-9 shrink-0 rounded-full bg-secondary text-foreground flex items-center justify-center"><X className="w-4 h-4" /></button>
        </div>
        <div className="max-h-[65dvh] overflow-y-auto p-5 space-y-5">
          {query.isFetching && <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" />{t("stationInfo.loading")}</p>}
          {(query.isError || (!query.isPending && !query.data)) && <div role="status" className="bg-primary/10 border border-primary/20 rounded-xl p-3 text-sm text-foreground">{t("stationInfo.unavailable")}<button onClick={() => void query.refetch()} className="block mt-2 font-semibold text-primary">{t("stationInfo.retry")}</button></div>}
          {sections.map(section => <section key={section.title}>
            <h3 className="flex gap-2 items-center text-sm font-semibold text-primary mb-3"><section.icon className="w-4 h-4" />{t(`stationInfo.${section.title}`)}</h3>
            <dl className="rounded-2xl border border-border bg-secondary/20 divide-y divide-border overflow-hidden">
              {section.keys.filter(key => key in record).map(key => <div key={key} {...(tv ? { tabIndex: 0 } : {})} className="px-3 py-2.5 grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-3 text-xs">
                <dt className="text-muted-foreground">{labels[key]?.[language === "fr" ? 0 : 1] ?? key.replace(/_/g, " ")}</dt>
                <dd className="text-foreground font-medium break-words min-w-0 select-text [overflow-wrap:anywhere]">{valueText(key, record[key])}</dd>
              </div>)}
            </dl>
          </section>)}
        </div>
      </DialogContent>
    </Dialog>
  );
}
