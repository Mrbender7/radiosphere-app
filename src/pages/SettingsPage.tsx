import { useTranslation } from "@/contexts/LanguageContext";
import { usePremium } from "@/contexts/PremiumContext";
import { useSleepTimer, SLEEP_TIMER_OPTIONS } from "@/contexts/SleepTimerContext";
import { useFavoritesContext } from "@/contexts/FavoritesContext";
import radioSphereLogo from "@/assets/radio-sphere-transparent.png.asset.json";
import hiroLogo from "@/assets/hiro.png";
import shibaRoyal from "@/assets/shiba-royal.png";
import { cn } from "@/lib/utils";
import { Wifi, Crown, Moon, CheckCircle, ChevronDown, TimerOff, Lock, Unlock, Heart, Download, Upload, ExternalLink, ShieldCheck, Sparkles, Trash2, RefreshCw, Rewind, FolderHeart, Car, LayoutGrid, Palette, SlidersHorizontal, AlarmClock, Music2, History } from "lucide-react";
import { useNowPlaying } from "@/contexts/NowPlayingContext";
import { PremiumPaywallModal } from "@/components/PremiumPaywallModal";
import { AlarmCard, AlarmBadge } from "@/components/AlarmCard";
import { SocialLinks } from "@/components/SocialLinks";
import { ShareRateButtons } from "@/components/ShareRateButtons";
import { SettingsBrandTitle } from "@/components/SettingsBrandTitle";
import { OtherAppsModal } from "@/components/OtherAppsModal";
import { EqualizerModal } from "@/components/EqualizerModal";
import { Switch } from "@/components/ui/switch";
import { useTheme } from "@/contexts/ThemeContext";
import { LANGUAGE_OPTIONS } from "@/i18n/translations";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Capacitor } from "@capacitor/core";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { UserGuideModal } from "@/components/UserGuideModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState, useRef, useCallback, useEffect } from "react";
import { searchStationByUrl, getCountries, type CountryInfo } from "@/services/RadioService";
import { setDiscoveriesCountryNative } from "@/plugins/RadioAutoPlugin";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "@/hooks/use-toast";
import { RadioStation } from "@/types/radio";


function CollapsibleSection({ icon: Icon, iconSrc, title, badge, children, openSignal }: { icon: React.ElementType; iconSrc?: string; title: string; badge?: React.ReactNode; children: React.ReactNode; /** Increment to open the section and scroll to it */ openSignal?: number }) {
  const [open, setOpen] = useState(!!openSignal);
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!openSignal) return;
    setOpen(true);
    rootRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  }, [openSignal]);
  return (
    <div ref={rootRef} className="w-full rounded-xl bg-accent p-4 mb-4 text-left transition-all">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-2"
        type="button"
      >
        {iconSrc ? (
          <img src={iconSrc} alt="" aria-hidden="true" className="w-12 h-12 object-contain shrink-0" />
        ) : (
          <Icon className="w-5 h-5 text-amber-400" />
        )}
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {badge && <span className="ml-auto">{badge}</span>}
        <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform duration-300 ml-auto", open && "rotate-180")} />
      </button>
      <div
        className={cn(
          "overflow-hidden transition-all duration-300 ease-in-out",
          open ? "max-h-[800px] opacity-100 mt-3" : "max-h-0 opacity-0"
        )}
      >
        {children}
      </div>
    </div>
  );
}

function CollapsibleDisclaimer({ icon: Icon, iconSize, title, desc }: { icon: React.ElementType; iconSize: string; title: string; desc: string }) {
  const [open, setOpen] = useState(false);
  return (
    <button
      onClick={() => setOpen(o => !o)}
      className="w-full rounded-xl border border-border bg-accent/50 p-4 mb-4 text-left transition-all"
    >
      <div className="flex items-center gap-3">
        <Icon className={cn(iconSize, "text-muted-foreground shrink-0")} />
        <h3 className="text-sm font-semibold text-foreground flex-1">{title}</h3>
        <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform duration-300", open && "rotate-180")} />
      </div>
      <div
        className={cn(
          "overflow-hidden transition-all duration-300 ease-in-out",
          open ? "max-h-40 opacity-100 mt-2" : "max-h-0 opacity-0"
        )}
      >
        <p className="text-xs text-muted-foreground leading-relaxed pl-[calc(theme(spacing.3)+theme(spacing.3))]">{desc}</p>
      </div>
    </button>
  );
}

interface SettingsPageProps {
  onReopenWelcome?: () => void;
  onResetApp?: () => void;
  /** Increment to open the radio alarm card (from the Premium news window) */
  alarmFocusSignal?: number;
  /** Opens the song history window (Premium) */
  onOpenSongHistory?: () => void;
}

export function SettingsPage({ onReopenWelcome, onResetApp, alarmFocusSignal, onOpenSongHistory }: SettingsPageProps) {
  const { language, setLanguage, t } = useTranslation();
  const { isPremium, lockPremium, restorePurchases, purchasePremium } = usePremium();
  const { premiumTheme, setPremiumTheme } = useTheme();
  const { enabled: songTitleEnabled, setEnabled: setSongTitleEnabled } = useNowPlaying();
  const [showHistoryPaywall, setShowHistoryPaywall] = useState(false);
  const { isActive, formattedTime, startTimer, cancelTimer } = useSleepTimer();
  const { favorites, importFavorites } = useFavoritesContext();
  const fileInputRef = useRef<HTMLInputElement>(null);

  
  const [customMinutes, setCustomMinutes] = useState("");
  const [unavailableStations, setUnavailableStations] = useState<RadioStation[]>([]);
  const [showUnavailableDialog, setShowUnavailableDialog] = useState(false);
  const [showOtherApps, setShowOtherApps] = useState(false);
  const [showEqualizer, setShowEqualizer] = useState(false);

  // v1.3.2: Android Auto Discoveries country preference
  const AA_DISCOVERIES_KEY = "radiosphere_aa_discoveries_country";
  const [aaCountry, setAaCountry] = useState<string>(() => {
    try { return localStorage.getItem(AA_DISCOVERIES_KEY) || ""; } catch { return ""; }
  });
  const [aaCountries, setAaCountries] = useState<CountryInfo[]>([]);
  const [aaCountriesLoading, setAaCountriesLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setAaCountriesLoading(true);
    getCountries()
      .then(list => { if (!cancelled) setAaCountries(list); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setAaCountriesLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const handleAaCountryChange = (value: string) => {
    const next = value === "__worldwide__" ? "" : value;
    setAaCountry(next);
    try { localStorage.setItem(AA_DISCOVERIES_KEY, next); } catch {}
    setDiscoveriesCountryNative(next);
  };


  const premiumFeatures = [
    { icon: Moon, title: t("premium.sleepTimer"), desc: t("premium.sleepTimerDesc") },
    { icon: Rewind, title: t("premium.recorder"), desc: t("premium.recorderDesc") },
    { icon: FolderHeart, title: t("premium.collections"), desc: t("premium.collectionsDesc") },
    { icon: SlidersHorizontal, title: t("premium.equalizer"), desc: t("premium.equalizerDesc") },
    { icon: AlarmClock, title: t("premium.alarm"), desc: t("premium.alarmDesc") },
    { icon: History, title: t("premium.songHistory"), desc: t("premium.songHistoryDesc") },
  ];

  return (
    <div className="relative flex-1 flex flex-col overflow-hidden">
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
      />
      <div className="relative z-10 flex-1 overflow-y-auto px-4 pb-24">
      <div className="grid grid-cols-[2.5rem_minmax(0,1fr)_2.5rem] items-center gap-2 mt-6 mb-6">
        <img src={hiroLogo} alt="Radio Sphere" className="w-10 h-10 object-contain shrink-0" />
        <SettingsBrandTitle />
        <span aria-hidden="true" />
      </div>


      <h2 className="settings-section-title text-xl font-heading font-bold mb-4 text-start">{t("settings.title")}</h2>


      {/* Language */}
      <div className="rounded-xl bg-accent p-4 mb-4">
        <h3 className="text-sm font-semibold text-foreground mb-1">{t("settings.language")}</h3>
        <p className="text-xs text-muted-foreground mb-3">{t("settings.languageDesc")}</p>
        <Select value={language} onValueChange={(v) => setLanguage(v as any)}>
          <SelectTrigger className="w-full rounded-lg bg-secondary text-foreground">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {LANGUAGE_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.flag} {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Sleep Timer */}
      <CollapsibleSection
        icon={Moon}
        title={t("sleepTimer.title")}
        badge={
          isActive ? (
            <span className="inline-flex items-center gap-1 bg-primary/20 text-primary rounded-full px-2.5 py-0.5 text-[10px] font-semibold font-mono">
              ⏱ {formattedTime}
            </span>
          ) : null
        }
      >
        <div className="relative">
          <div className={cn(!isPremium && "pointer-events-none opacity-50")}>
            <p className="text-xs text-muted-foreground mb-3">{t("sleepTimer.desc")}</p>

            <div className="grid grid-cols-3 gap-2 mb-3">
              {SLEEP_TIMER_OPTIONS.map(opt => (
                <button
                  key={opt.minutes}
                  onClick={(e) => { e.stopPropagation(); startTimer(opt.minutes); }}
                  className={cn(
                    "py-2.5 rounded-lg text-xs font-semibold transition-all",
                    "bg-secondary text-muted-foreground hover:bg-primary hover:text-primary-foreground"
                  )}
                >
                  {t(`sleepTimer.${opt.minutes}`)}
                </button>
              ))}
            </div>

            {/* Custom timer input */}
            <div className="flex gap-2 mb-3">
              <Input
                type="number"
                min="1"
                max="999"
                placeholder={t("sleepTimer.customPlaceholder")}
                value={customMinutes}
                onChange={(e) => setCustomMinutes(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                className="flex-1 h-9 text-xs bg-secondary border-border"
              />
              <Button
                onClick={(e) => {
                  e.stopPropagation();
                  const mins = parseInt(customMinutes);
                  if (mins > 0) {
                    startTimer(mins);
                    setCustomMinutes("");
                  }
                }}
                size="sm"
                className="h-9 px-4 text-xs font-semibold"
                disabled={!customMinutes || parseInt(customMinutes) <= 0}
              >
                {t("sleepTimer.customGo")}
              </Button>
            </div>

            {isActive && (
              <Button
                onClick={(e) => { e.stopPropagation(); cancelTimer(); }}
                variant="outline"
                size="sm"
                className="w-full rounded-lg border-destructive/30 text-destructive text-xs gap-1.5"
              >
                <TimerOff className="w-3.5 h-3.5" />
                {t("sleepTimer.cancel")}
              </Button>
            )}
          </div>
          {!isPremium && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
              <span className="inline-flex items-center gap-1.5 text-sm font-black uppercase tracking-widest -rotate-12 border-4 border-amber-400 px-4 py-2 rounded-xl text-amber-400 bg-background/80 backdrop-blur-sm select-none shadow-lg shadow-amber-500/30">
                <Crown className="w-4 h-4" />
                Premium
              </span>
            </div>
          )}
        </div>
      </CollapsibleSection>

      {/* Radio alarm — evening timer and morning alarm sit together */}
      <div className="tv:hidden">
      <CollapsibleSection icon={AlarmClock} title={t("alarm.title")} badge={<AlarmBadge />} openSignal={alarmFocusSignal}>
        <AlarmCard />
      </CollapsibleSection>
      </div>

      {/* Song title shown in the players + song history (Premium) */}
      <CollapsibleSection icon={Music2} title={t("songs.section")}>
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-secondary/50">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-foreground">{t("songs.showTitle")}</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">{t("songs.showTitleDesc")}</p>
            </div>
            <Switch
              checked={songTitleEnabled}
              onCheckedChange={setSongTitleEnabled}
              aria-label={t("songs.showTitle")}
            />
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="w-full gap-1.5"
            onClick={() => (isPremium ? onOpenSongHistory?.() : setShowHistoryPaywall(true))}
          >
            {isPremium ? <History className="w-4 h-4" /> : <Lock className="w-4 h-4 text-amber-400" />}
            {t("history.title")}
          </Button>
        </div>
      </CollapsibleSection>
      <PremiumPaywallModal open={showHistoryPaywall} onOpenChange={setShowHistoryPaywall} />

      {/* Favorites management */}
      <CollapsibleSection icon={Heart} title={t("favorites.manage")}>
        <div className="space-y-2">
          <Button
            onClick={async () => {
              if (favorites.length === 0) {
                toast({ title: t("favorites.noFavoritesToExport") });
                return;
              }
              const header = "name,streamUrl,country,tags,homepage";
              const rows = favorites.map(s =>
                [s.name, s.streamUrl, s.country, s.tags.join(";"), s.homepage]
                  .map(v => `"${(v || "").replace(/"/g, '""')}"`)
                  .join(",")
              );
              const csv = [header, ...rows].join("\n");

              if (Capacitor.isNativePlatform()) {
                try {
                  const result = await Filesystem.writeFile({
                    path: "radiosphere_favorites.csv",
                    data: btoa(unescape(encodeURIComponent(csv))),
                    directory: Directory.Cache,
                  });
                  await Share.share({
                    title: "Radio Sphere Favorites",
                    url: result.uri,
                  });
                } catch {
                  toast({ title: `❌ ${t("favorites.importError")}`, variant: "destructive" });
                }
              } else {
                const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "radiosphere_favorites.csv";
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                setTimeout(() => URL.revokeObjectURL(url), 1000);
                toast({ title: `✅ ${t("favorites.exported")}` });
              }
            }}
            variant="outline"
            size="sm"
            className="tv:hidden w-full rounded-lg text-xs gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            {t("favorites.export")}
          </Button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv,text/comma-separated-values,application/csv,application/vnd.ms-excel"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = (ev) => {
                try {
                  const text = ev.target?.result as string;
              const lines = text.split("\n").filter(l => l.trim());
                  const dataLines = lines.slice(1);
                  const stations: RadioStation[] = dataLines.map((line, i) => {
                    // Proper CSV parsing: split on commas respecting quoted fields
                    const cols: string[] = [];
                    let current = "";
                    let inQuotes = false;
                    for (let j = 0; j < line.length; j++) {
                      const ch = line[j];
                      if (inQuotes) {
                        if (ch === '"' && line[j + 1] === '"') { current += '"'; j++; }
                        else if (ch === '"') { inQuotes = false; }
                        else { current += ch; }
                      } else {
                        if (ch === '"') { inQuotes = true; }
                        else if (ch === ',') { cols.push(current); current = ""; }
                        else { current += ch; }
                      }
                    }
                    cols.push(current);
                    return {
                      id: `import-${Date.now()}-${i}`,
                      name: cols[0] || "Unknown",
                      streamUrl: cols[1] || "",
                      country: cols[2] || "",
                      countryCode: "",
                      tags: cols[3] ? cols[3].split(";").filter(Boolean) : [],
                      language: "",
                      codec: "",
                      bitrate: 0,
                      votes: 0,
                      logo: "",
                      homepage: cols[4] || "",
                    };
                  }).filter(s => s.streamUrl);
                  const count = importFavorites(stations);
                  toast({ title: `✅ ${count} ${t("favorites.imported")}` });

                  // Refresh metadata from Radio Browser for imported stations
                  if (count > 0) {
                    toast({ title: `🔄 ${t("favorites.refreshingMetadata")}` });
                    (async () => {
                      const notFound: RadioStation[] = [];
                      for (const station of stations) {
                        try {
                          const found = await searchStationByUrl(station.streamUrl);
                          if (found) {
                            // Update the favorite in place with full metadata
                            importFavorites([{
                              ...found,
                              id: found.id, // use the real Radio Browser UUID
                            }]);
                          } else {
                            notFound.push(station);
                          }
                        } catch {
                          notFound.push(station);
                        }
                      }
                      toast({ title: `✅ ${t("favorites.metadataRefreshed")}` });
                      if (notFound.length > 0) {
                        setUnavailableStations(notFound);
                        setShowUnavailableDialog(true);
                      }
                    })();
                  }
                } catch {
                  toast({ title: `❌ ${t("favorites.importError")}`, variant: "destructive" });
                }
              };
              reader.readAsText(file);
              e.target.value = "";
            }}
          />
          <Button
            onClick={() => fileInputRef.current?.click()}
            variant="outline"
            size="sm"
            className="tv:hidden w-full rounded-lg text-xs gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            {t("favorites.import")}
          </Button>

          <Button
            onClick={async () => {
              if (favorites.length === 0) {
                toast({ title: t("favorites.noFavoritesToExport") });
                return;
              }
              toast({ title: `🔄 ${t("favorites.refreshingMetadata")}` });
              const notFound: RadioStation[] = [];
              for (const station of favorites) {
                try {
                  const found = await searchStationByUrl(station.streamUrl);
                  if (found) {
                    importFavorites([{ ...found, id: found.id }]);
                  } else {
                    notFound.push(station);
                  }
                } catch {
                  notFound.push(station);
                }
              }
              toast({ title: `✅ ${t("favorites.metadataRefreshed")}` });
              if (notFound.length > 0) {
                setUnavailableStations(notFound);
                setShowUnavailableDialog(true);
              }
            }}
            variant="outline"
            size="sm"
            className="w-full rounded-lg text-xs gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {t("favorites.refreshMetadata")}
          </Button>


        </div>
      </CollapsibleSection>


      <CollapsibleSection
        icon={Crown}
        iconSrc={shibaRoyal}
        title={t("premium.title")}
        badge={
          isPremium ? (
            <span className="inline-flex items-center gap-1 bg-amber-500/20 text-amber-400 rounded-full px-2.5 py-0.5 text-[10px] font-semibold">
              <CheckCircle className="w-3 h-3" /> {t("premium.active")}
            </span>
          ) : null
        }
      >
        <div className="relative">
          <div>
            <p className="text-xs text-muted-foreground mb-3">{t("premium.subtitle")}</p>

            <div className="space-y-2 mb-3">
              {premiumFeatures.map(({ icon: Icon, title, desc }) => (
                <div key={title} className="flex items-start gap-3 p-2.5 rounded-lg bg-secondary/50">
                  <Icon className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-foreground">{title}</p>
                    <p className="text-[10px] text-muted-foreground">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-[9px] text-muted-foreground text-center mt-2">{t("premium.disclaimer")}</p>
          </div>
        </div>

        {/* Equalizer shortcut — premium members only */}
        {isPremium && (
          <div className="mt-4 pt-3 border-t border-border">
            <button
              onClick={() => setShowEqualizer(true)}
              className="w-full flex items-center justify-between gap-3 p-3 rounded-lg bg-secondary/50 text-left"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-primary shrink-0" />
                  {t("equalizer.title")}
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5">{t("equalizer.settingDesc")}</p>
              </div>
              <ChevronDown className="w-4 h-4 text-muted-foreground -rotate-90" />
            </button>
          </div>
        )}

        {/* Premium theme toggle — premium members only */}
        {isPremium && (
          <div className="mt-4 pt-3 border-t border-border">
            <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-secondary/50">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-primary shrink-0" />
                  {t("premiumTheme.settingLabel")}
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5">{t("premiumTheme.settingDesc")}</p>
              </div>
              <Switch
                checked={premiumTheme}
                onCheckedChange={(v) => {
                  setPremiumTheme(v);
                  toast({ title: v ? t("premiumTheme.enabledToast") : t("premiumTheme.disabledToast") });
                }}
                aria-label={t("premiumTheme.settingLabel")}
              />
            </div>
          </div>
        )}

        {/* Buy button — only visible when not premium */}
        {!isPremium && (
          <div className="mt-4 pt-3 border-t border-border space-y-2">
            <Button
              onClick={() => purchasePremium()}
              className="w-full h-12 text-sm font-semibold bg-gradient-to-r from-amber-400 to-orange-500 text-black hover:from-amber-500 hover:to-orange-600 rounded-lg shadow-lg shadow-amber-500/30 gap-2"
            >
              <Crown className="w-4 h-4" />
              {t("premium.buyLifetime")}
            </Button>
            <p className="text-[9px] text-muted-foreground text-center">{t("premium.priceNote")}</p>
          </div>
        )}


        {/* Restore purchases */}
        <div className="mt-3 pt-3 border-t border-border">
          <Button
            onClick={async () => {
              try {
                await restorePurchases();
                if (isPremium) {
                  toast({ title: "✅ " + t("premium.restoreSuccess") });
                } else {
                  toast({ title: t("premium.restoreNone") });
                }
              } catch {
                toast({ title: t("premium.restoreNone") });
              }
            }}
            variant="outline"
            size="sm"
            className="w-full rounded-lg text-xs gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {t("premium.restorePurchases")}
          </Button>
        </div>

        <div className="mt-3 pt-3 border-t border-border flex justify-center">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent("open-premium-news"))}
            className="text-xs text-primary hover:underline"
          >
            ✨ {t("premiumNews.whatsNew")}
          </button>
        </div>

      </CollapsibleSection>


      {/* Android Auto Discoveries (v1.3.2) */}
      <div className="tv:hidden">
      <CollapsibleSection icon={Car} title={t("settings.aaDiscoveriesTitle")}>
        <p className="text-xs text-muted-foreground mb-3">
          {t("settings.aaDiscoveriesHint")}
        </p>
        <label className="text-xs font-medium text-foreground mb-2 block">
          {t("settings.aaDiscoveriesCountryLabel")}
        </label>
        <Select
          value={aaCountry === "" ? "__worldwide__" : aaCountry}
          onValueChange={handleAaCountryChange}
        >
          <SelectTrigger className="w-full rounded-lg bg-secondary text-foreground">
            <SelectValue placeholder={aaCountriesLoading ? "..." : t("settings.aaDiscoveriesWorldwide")} />
          </SelectTrigger>
          <SelectContent className="max-h-72">
            <SelectItem value="__worldwide__">🌍 {t("settings.aaDiscoveriesWorldwide")}</SelectItem>
            {aaCountries.map((c) => (
              <SelectItem key={c.iso_3166_1 || c.name} value={c.name}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </CollapsibleSection>
      </div>

      {/* User Guide */}
      <UserGuideModal onReopenWelcome={onReopenWelcome} />

      {/* Data usage / Local data / Radio source moved into UserGuideModal */}

      {/* Rate & Share */}
      <div className="tv:hidden"><ShareRateButtons /></div>

      {/* Privacy Policy */}
      <a
        href="https://radiosphere.be/app-privacy.html"
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-center gap-1.5 text-xs text-primary hover:underline mb-3"
      >
        <ShieldCheck className="w-3.5 h-3.5" />
        {t("settings.privacyPolicy")}
      </a>

      {/* Website + Other apps */}
      <div className="flex items-center justify-center gap-4 mb-3 flex-wrap">
        <a
          href="https://radiosphere.be"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 text-xs text-primary hover:underline"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          {t("common.website")}
        </a>
        <button
          onClick={() => setShowOtherApps(true)}
          className="tv:hidden flex items-center gap-1.5 text-xs text-primary hover:underline"
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          {t("common.otherApps")}
        </button>
      </div>

      <OtherAppsModal open={showOtherApps} onOpenChange={setShowOtherApps} />


      {/* Social links */}
      <SocialLinks className="mb-4 tv:hidden" />

      {/* Reopen welcome page */}
      {onReopenWelcome && (
        <button
          onClick={onReopenWelcome}
          className="flex items-center justify-center gap-1.5 text-xs text-primary hover:underline mb-3 w-full"
        >
          <Sparkles className="w-3.5 h-3.5" />
          {t("settings.reopenWelcome")}
        </button>
      )}

      {/* Reset app */}
      {onResetApp && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <button className="flex items-center justify-center gap-1.5 text-xs text-destructive hover:underline mb-4 w-full">
              <Trash2 className="w-3.5 h-3.5" />
              {t("settings.resetApp")}
            </button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("settings.resetApp")}</AlertDialogTitle>
              <AlertDialogDescription>{t("settings.resetConfirm")}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
              <AlertDialogAction
                onClick={onResetApp}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {t("settings.resetButton")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      {/* Unavailable stations dialog after import */}
      <Dialog open={showUnavailableDialog} onOpenChange={setShowUnavailableDialog}>
        <DialogContent className="max-w-sm rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-sm">{t("favorites.unavailableStations")}</DialogTitle>
            <DialogDescription className="text-xs">
              {t("favorites.unavailableDesc")}
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-60">
            <div className="space-y-2">
              {unavailableStations.map((s, i) => (
                <div key={i} className="flex items-center gap-2 p-2 rounded-lg bg-secondary/50">
                  <Wifi className="w-3.5 h-3.5 text-destructive shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-medium truncate">{s.name}</p>
                    <p className="text-[10px] text-muted-foreground truncate">{s.streamUrl}</p>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
          <DialogFooter>
            <DialogClose asChild>
              <Button size="sm" className="w-full text-xs">{t("favorites.understood")}</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Equalizer modal */}
      <EqualizerModal open={showEqualizer} onClose={() => setShowEqualizer(false)} />

    </div>
    </div>
  );
}
