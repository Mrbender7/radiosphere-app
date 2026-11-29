import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePlayer } from "@/contexts/PlayerContext";
import { useStreamBuffer } from "@/contexts/StreamBufferContext";
import { cleanSongTitle, SongTitle } from "@/lib/songTitle";
import { addSongToHistory, loadSongHistory, saveSongHistory, SongHistoryEntry } from "@/lib/songHistory";
import { RadioAutoPlugin, setNativeNowPlayingEnabled } from "@/plugins/RadioAutoPlugin";

const ENABLED_KEY = "radiosphere_show_song_title";
/** Preview-only: lets a title be simulated where no station title can be read (browser). */
export const DEBUG_NOW_PLAYING_EVENT = "radiosphere:debug-now-playing";

interface NowPlayingContextType {
  /** Song to show for the station being played, or null (unknown, paused, time-shifted, switched off) */
  song: SongTitle | null;
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
  history: SongHistoryEntry[];
  clearHistory: () => void;
}

const NowPlayingContext = createContext<NowPlayingContextType | null>(null);

function readEnabled(): boolean {
  try {
    return localStorage.getItem(ENABLED_KEY) !== "false";
  } catch {
    return true;
  }
}

function isNativeAndroid(): boolean {
  try {
    const cap = (window as any).Capacitor;
    return !!cap?.isNativePlatform?.() && cap?.getPlatform?.() === "android";
  } catch {
    return false;
  }
}

export function NowPlayingProvider({ children }: { children: React.ReactNode }) {
  const { currentStation, isPlaying } = usePlayer();
  const { isLive } = useStreamBuffer();
  const [enabled, setEnabledState] = useState(readEnabled);
  const [current, setCurrent] = useState<(SongTitle & { stationId: string }) | null>(null);
  const [history, setHistory] = useState<SongHistoryEntry[]>(loadSongHistory);

  const stationRef = useRef(currentStation);
  stationRef.current = currentStation;
  // The title read from the station is the live one: while listening in the past it would be wrong.
  const active = enabled && isLive;
  const activeRef = useRef(active);
  activeRef.current = active;

  const handleRaw = useCallback((raw: string, stationId?: string) => {
    const station = stationRef.current;
    if (!station || !activeRef.current) return;
    if (stationId && stationId !== station.id) return;
    const cleaned = cleanSongTitle(raw, station.name);
    if (!cleaned) {
      setCurrent(null);
      return;
    }
    setCurrent(prev =>
      prev && prev.stationId === station.id && prev.display === cleaned.display
        ? prev
        : { ...cleaned, stationId: station.id },
    );
    setHistory(prev => {
      const next = addSongToHistory(prev, {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        artist: cleaned.artist,
        title: cleaned.title,
        display: cleaned.display,
        at: Date.now(),
        station,
      });
      if (next !== prev) saveSongHistory(next);
      return next;
    });
  }, []);

  // A title belongs to one station and to the moment it was read.
  useEffect(() => {
    setCurrent(null);
  }, [currentStation?.id, active]);

  // A short pause keeps the title; after a longer one it is out of date.
  useEffect(() => {
    if (isPlaying) return;
    const id = window.setTimeout(() => setCurrent(null), 30_000);
    return () => window.clearTimeout(id);
  }, [isPlaying]);

  // Android: the playback service reads the title and sends it here.
  useEffect(() => {
    if (!isNativeAndroid()) return;
    let remove: (() => void) | null = null;
    let cancelled = false;
    RadioAutoPlugin.addListener("nowPlaying", data => handleRaw(data?.raw ?? "", data?.stationId || undefined))
      .then(handle => {
        if (cancelled) handle.remove();
        else remove = () => handle.remove();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      remove?.();
    };
  }, [handleRaw]);

  useEffect(() => {
    setNativeNowPlayingEnabled(active);
  }, [active]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const handler = (e: Event) => handleRaw(String((e as CustomEvent).detail?.raw ?? ""));
    window.addEventListener(DEBUG_NOW_PLAYING_EVENT, handler);
    return () => window.removeEventListener(DEBUG_NOW_PLAYING_EVENT, handler);
  }, [handleRaw]);

  const setEnabled = useCallback((value: boolean) => {
    setEnabledState(value);
    try {
      localStorage.setItem(ENABLED_KEY, value ? "true" : "false");
    } catch {}
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    saveSongHistory([]);
  }, []);

  const song = useMemo<SongTitle | null>(() => {
    if (!active || !isPlaying || !current || current.stationId !== currentStation?.id) return null;
    return { artist: current.artist, title: current.title, display: current.display };
  }, [active, isPlaying, current, currentStation?.id]);

  const value = useMemo(
    () => ({ song, enabled, setEnabled, history, clearHistory }),
    [song, enabled, setEnabled, history, clearHistory],
  );

  return <NowPlayingContext.Provider value={value}>{children}</NowPlayingContext.Provider>;
}

export function useNowPlaying(): NowPlayingContextType {
  const ctx = useContext(NowPlayingContext);
  if (!ctx) throw new Error("useNowPlaying must be used within NowPlayingProvider");
  return ctx;
}
