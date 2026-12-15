import { useState, useCallback, useEffect } from "react";
import { preloadImages } from "@/lib/preloadImages";
import tbmLogo from "@/assets/tbm-logo.webp";
import stationPlaceholder from "@/assets/station-placeholder.webp";
import { usePlayer } from "@/contexts/PlayerContext";
import { PremiumProvider } from "@/contexts/PremiumContext";
import { useFavoritesContext } from "@/contexts/FavoritesContext";
import { useTranslation } from "@/contexts/LanguageContext";
import { SleepTimerProvider } from "@/contexts/SleepTimerContext";
import { BottomNav, TabId } from "@/components/BottomNav";
import { MiniPlayer } from "@/components/MiniPlayer";
import { FullScreenPlayer } from "@/components/FullScreenPlayer";
import { HomePage } from "@/pages/HomePage";
import { SearchPage } from "@/pages/SearchPage";
import { LibraryPage } from "@/pages/LibraryPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { WelcomePage } from "@/pages/WelcomePage";
import { ExitConfirmDialog } from "@/components/ExitConfirmDialog";
import { SleepTimerIndicator } from "@/components/SleepTimerIndicator";
import { PremiumNewsModal, OPEN_ALARM_SETTINGS_EVENT } from "@/components/PremiumNewsModal";
import { AlarmProvider } from "@/contexts/AlarmContext";
import { AlarmRingingBanner } from "@/components/AlarmRingingBanner";
import { NowPlayingProvider } from "@/contexts/NowPlayingContext";
import { SongHistorySheet } from "@/components/SongHistorySheet";
import { PremiumThemeSplash } from "@/components/PremiumThemeSplash";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { EqualizerProvider } from "@/contexts/EqualizerContext";

import { useBackButton } from "@/hooks/useBackButton";
import { useTvMode } from "@/hooks/useTvMode";
import { useTvNavigation, closeTopTvLayer } from "@/hooks/useTvNavigation";
import { TvSideNav } from "@/components/TvSideNav";
import type { Language } from "@/i18n/translations";
import { clearNativeAppData, consumeWidgetLaunch, RadioAutoPlugin } from "@/plugins/RadioAutoPlugin";
import { runWidgetLaunch } from "@/lib/widgetLaunch";

const ONBOARDING_KEY = "radiosphere_onboarded";
function hasCompletedOnboarding(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_KEY) === "true";
  } catch {
    return false;
  }
}

const Index = () => {
  const [activeTab, setActiveTab] = useState<TabId>("home");
  const [selectedGenre, setSelectedGenre] = useState<string | undefined>();
  const [showExitDialog, setShowExitDialog] = useState(false);
  const [showWelcome, setShowWelcome] = useState(!hasCompletedOnboarding());
  const { favorites, toggleFavorite, isFavorite, recent } = useFavoritesContext();
  const { isFullScreen, closeFullScreen, currentStation, play, togglePlay } = usePlayer();
  const { setLanguage, t } = useTranslation();
  const tv = useTvMode();
  useTvNavigation(tv, t("tv.textEntryFailed"));

  // Artwork is fetched ahead so tiles and the player do not pop in.
  useEffect(() => {
    preloadImages([tbmLogo, stationPlaceholder, ...recent.map(s => s.logo), ...favorites.map(s => s.logo)]);
  }, [recent, favorites]);

  const [showSongHistory, setShowSongHistory] = useState(false);
  const openSongHistory = useCallback(() => setShowSongHistory(true), []);
  const [alarmFocusSignal, setAlarmFocusSignal] = useState(0);
  useEffect(() => {
    const handler = () => {
      setSelectedGenre(undefined);
      setActiveTab("settings");
      setAlarmFocusSignal(n => n + 1);
    };
    window.addEventListener(OPEN_ALARM_SETTINGS_EVENT, handler);
    return () => window.removeEventListener(OPEN_ALARM_SETTINGS_EVENT, handler);
  }, []);

  // Cold widget taps open the WebView with a one-shot native action. Waiting for onboarding
  // avoids starting audio behind the welcome screen; consumeWidgetLaunch prevents replays.
  useEffect(() => {
    if (showWelcome) return;
    const isNativeAndroid = !!(window as any).Capacitor?.isNativePlatform?.()
      && (window as any).Capacitor?.getPlatform?.() === 'android';
    if (!isNativeAndroid) return;
    let cancelled = false;
    let removeListener: (() => void) | undefined;
    const dispatch = (launch: import('@/lib/widgetLaunch').WidgetLaunch) => {
      if (cancelled) return;
      void runWidgetLaunch(launch, {
        playStation: play,
        togglePlayback: togglePlay,
        openAlarm: () => window.dispatchEvent(new Event(OPEN_ALARM_SETTINGS_EVENT)),
      });
    };
    consumeWidgetLaunch().then(dispatch);
    RadioAutoPlugin.addListener('widgetAction', dispatch)
      .then(listener => {
        if (cancelled) listener.remove();
        else removeListener = () => listener.remove();
      })
      .catch(() => {});
    return () => { cancelled = true; removeListener?.(); };
  }, [showWelcome, play, togglePlay]);

  const handleTagClick = useCallback((tag: string) => {
    setSelectedGenre(tag);
    setActiveTab("search");
  }, []);

  const handleTabChange = useCallback((tab: TabId) => {
    if (tab !== "search") setSelectedGenre(undefined);
    setActiveTab(tab);
  }, []);

  const handleWelcomeComplete = useCallback((lang: Language) => {
    setLanguage(lang);
    try { localStorage.setItem(ONBOARDING_KEY, "true"); } catch {}
    setShowWelcome(false);
  }, [setLanguage]);

  const handleReopenWelcome = useCallback(() => {
    setShowWelcome(true);
  }, []);

  const handleResetApp = useCallback(async () => {
    try { await clearNativeAppData(); } catch {}
    try { localStorage.clear(); sessionStorage.clear(); } catch {}
    try {
      const dbs = await window.indexedDB.databases();
      for (const db of dbs) {
        if (db.name) window.indexedDB.deleteDatabase(db.name);
      }
    } catch {}
    window.location.reload();
  }, []);

  useBackButton({
    onBack: () => {
      if (showWelcome) return;
      if (showSongHistory) {
        setShowSongHistory(false);
        return;
      }
      if (isFullScreen) {
        closeFullScreen();
      } else {
        setActiveTab("home");
      }
    },
    onDoubleBackHome: () => setShowExitDialog(true),
    isHome: activeTab === "home",
    isFullScreen,
    exitOnSingleBack: tv,
    onBackFirst: tv ? closeTopTvLayer : undefined,
  });

  if (showWelcome) {
    return <WelcomePage onComplete={handleWelcomeComplete} />;
  }

  return (
    <PremiumProvider>
      <ThemeProvider>
      <EqualizerProvider>
      <SleepTimerProvider>
      <AlarmProvider>
      <NowPlayingProvider>
        <SleepTimerIndicator />
        <AlarmRingingBanner />
        <div className="flex flex-col h-full bg-background tv:ps-[5.5rem]" style={{ paddingTop: tv ? 0 : 'env(safe-area-inset-top, 24px)' }}>
          <div className={`flex-1 flex flex-col overflow-hidden ${currentStation ? 'pb-36 tv:pb-16' : 'pb-16 tv:pb-0'}`}>
            {activeTab === "home" && <HomePage recent={recent} favorites={favorites} isFavorite={isFavorite} onToggleFavorite={toggleFavorite} onGenreClick={handleTagClick} />}
            {activeTab === "search" && <SearchPage isFavorite={isFavorite} onToggleFavorite={toggleFavorite} initialGenre={selectedGenre} />}
            {activeTab === "library" && <LibraryPage favorites={favorites} isFavorite={isFavorite} onToggleFavorite={toggleFavorite} />}
            {activeTab === "settings" && <SettingsPage onReopenWelcome={handleReopenWelcome} onResetApp={handleResetApp} alarmFocusSignal={alarmFocusSignal} onOpenSongHistory={openSongHistory} />}
          </div>
          <MiniPlayer />
          {tv ? <TvSideNav activeTab={activeTab} onTabChange={handleTabChange} /> : <BottomNav activeTab={activeTab} onTabChange={handleTabChange} />}
          <FullScreenPlayer onTagClick={handleTagClick} onOpenHistory={openSongHistory} />
          <SongHistorySheet open={showSongHistory} onClose={() => setShowSongHistory(false)} />
          <ExitConfirmDialog open={showExitDialog} onOpenChange={setShowExitDialog} />
          <PremiumNewsModal />
          <PremiumThemeSplash />
        </div>
      </NowPlayingProvider>
      </AlarmProvider>
      </SleepTimerProvider>
      </EqualizerProvider>
      </ThemeProvider>
    </PremiumProvider>
  );
};

export default Index;
