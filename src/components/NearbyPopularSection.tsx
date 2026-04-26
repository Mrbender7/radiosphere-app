import { useMemo, useState } from "react";
import { MapPin } from "lucide-react";
import { RadioStation } from "@/types/radio";
import { StationCard } from "@/components/StationCard";
import { ScrollableRow } from "@/components/ScrollableRow";
import { useNearbyPopular } from "@/hooks/useNearbyPopular";
import { useTranslation } from "@/contexts/LanguageContext";
import { translateLanguageName } from "@/i18n/languageNames";
import { cn } from "@/lib/utils";

const ALL_LANGUAGES = "__all__";

interface NearbyPopularSectionProps {
  enabled: boolean;
  isFavorite: (id: string) => boolean;
  onToggleFavorite: (station: RadioStation) => void;
}

export function NearbyPopularSection({ enabled, isFavorite, onToggleFavorite }: NearbyPopularSectionProps) {
  const { t, language } = useTranslation();
  const { country, stations } = useNearbyPopular(enabled);
  const [selectedLang, setSelectedLang] = useState<string>(ALL_LANGUAGES);

  // Build the language list dynamically from the stations payload.
  const availableLanguages = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of stations) {
      if (!s.language) continue;
      // Radio-Browser sometimes returns multiple languages comma-separated
      const langs = s.language
        .split(/[,;]/)
        .map(l => l.trim().toLowerCase())
        .filter(Boolean);
      for (const l of langs) {
        counts.set(l, (counts.get(l) ?? 0) + 1);
      }
    }
    // Sort by frequency desc, keep up to 6 chips
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([value]) => value);
  }, [stations]);

  const filtered = useMemo(() => {
    if (selectedLang === ALL_LANGUAGES) return stations.slice(0, 10);
    return stations
      .filter(s => s.language && s.language.toLowerCase().includes(selectedLang))
      .slice(0, 10);
  }, [stations, selectedLang]);

  if (!enabled || !country || stations.length === 0) return null;

  return (
    <section className="mb-3">
      <h2 className="text-lg font-heading font-semibold mb-2 bg-gradient-to-r from-[hsl(220,90%,60%)] to-[hsl(280,80%,60%)] bg-clip-text text-transparent flex items-center gap-2">
        <MapPin className="w-4 h-4 text-[hsl(220,90%,60%)]" />
        {t("home.nearbyPopular")}
      </h2>

      {availableLanguages.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto pb-2 mb-1 scrollbar-hide">
          <LangChip
            label={t("home.allLanguages")}
            active={selectedLang === ALL_LANGUAGES}
            onClick={() => setSelectedLang(ALL_LANGUAGES)}
          />
          {availableLanguages.map(lang => (
            <LangChip
              key={lang}
              label={translateLanguageName(lang, language)}
              active={selectedLang === lang}
              onClick={() => setSelectedLang(lang)}
            />
          ))}
        </div>
      )}

      {filtered.length > 0 ? (
        <ScrollableRow>
          {filtered.map(s => (
            <StationCard
              key={s.id}
              station={s}
              isFavorite={isFavorite(s.id)}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </ScrollableRow>
      ) : (
        <p className="text-sm text-muted-foreground">{t("home.noStationsForLanguage")}</p>
      )}
    </section>
  );
}

function LangChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex-shrink-0 px-3 py-1 rounded-full text-xs font-medium transition-all border",
        active
          ? "bg-gradient-to-r from-[hsl(220,90%,60%)] to-[hsl(280,80%,60%)] text-white border-transparent shadow-md"
          : "bg-accent/40 text-muted-foreground border-border/40 hover:bg-accent"
      )}
    >
      {label}
    </button>
  );
}
