import React, { createContext, useContext, useState, useRef, useCallback, useEffect } from "react";
import { isTv, shouldKeepScreenOn } from "@/lib/tvMode";
import { RadioStation } from "@/types/radio";
import { toast } from "@/hooks/use-toast";
import { ToastAction } from "@/components/ui/toast";
import { planDeadStreamToast } from "@/lib/deadStreamToast";
import { isStationSafe } from "@/services/contentFilter";
import { reportStationClick } from "@/services/RadioService";
import { notifyNativePlaybackState, playStationNative } from "@/plugins/RadioAutoPlugin";
import { playTarget } from "@/lib/carPlayback";
import { useTranslation } from "@/contexts/LanguageContext";
import { useCast } from "@/hooks/useCast";
import { stationPlaceholderPublicUrl } from "@/lib/stationArtwork";

// Note: The old Capawesome foreground service has been removed in v2.2.9.
// Lock screen / notification controls are now handled by the native MediaPlaybackService
// via notifyNativePlaybackState() which creates a proper MediaStyle notification.

// Global audio instance — survives React lifecycle, never destroyed by re-renders
// Exported so StreamBufferContext can swap src for seek-back
export const globalAudio = new Audio();
(globalAudio as any).playsInline = true;
globalAudio.preload = "auto";

// Silent 1-second WAV as base64 data URI (~1KB) — keeps Android WebView process alive
const SILENCE_DATA_URI = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";
const silentAudio = new Audio();
silentAudio.loop = true;
silentAudio.volume = 0.01;
silentAudio.src = SILENCE_DATA_URI;

function startSilentLoop() {
  silentAudio.play().catch(() => {});
}

function stopSilentLoop() {
  silentAudio.pause();
  silentAudio.currentTime = 0;
}

interface PlayerState {
  currentStation: RadioStation | null;
  isPlaying: boolean;
  isBuffering: boolean;
  volume: number;
  isFullScreen: boolean;
}

interface PlayerContextType extends PlayerState {
  play: (station: RadioStation) => void;
  togglePlay: () => void;
  setVolume: (v: number) => void;
  openFullScreen: () => void;
  closeFullScreen: () => void;
  isCastAvailable: boolean;
  isCasting: boolean;
  castDeviceName: string | null;
  castUiMode: import("@/hooks/useCast").CastUiMode;
  castInitState: import("@/hooks/useCast").CastInitState;
  startCast: () => void;
  stopCast: () => void;
}

const PlayerContext = createContext<PlayerContextType | null>(null);

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error("usePlayer must be inside PlayerProvider");
  return ctx;
}

export function PlayerProvider({ children, onStationPlay, isFavorite, onRemoveFavorite }: {
  children: React.ReactNode;
  onStationPlay?: (station: RadioStation) => void;
  isFavorite?: (id: string) => boolean;
  onRemoveFavorite?: (station: RadioStation) => void;
}) {
  const { t } = useTranslation();

  // Refs so long-lived audio listeners always see the latest language and favorites.
  const tRef = useRef(t);
  const isFavoriteRef = useRef(isFavorite);
  const onRemoveFavoriteRef = useRef(onRemoveFavorite);
  useEffect(() => {
    tRef.current = t;
    isFavoriteRef.current = isFavorite;
    onRemoveFavoriteRef.current = onRemoveFavorite;
  });

  // Dead stream: plain info toast, or an interactive one (Remove) when the station is a favorite.
  const notifyStreamDead = useCallback((station: RadioStation | null) => {
    const tr = tRef.current;
    const fav = !!station && !!isFavoriteRef.current?.(station.id);
    const plan = planDeadStreamToast(fav);
    toast({
      title: tr("player.stationUnavailable"),
      description: tr(plan.descriptionKey),
      variant: "destructive",
      duration: plan.duration,
      action: plan.showRemoveAction && station ? (
        <ToastAction
          altText={tr("player.removeFromFavorites")}
          onClick={() => {
            if (isFavoriteRef.current?.(station.id)) onRemoveFavoriteRef.current?.(station);
          }}
        >
          {tr("player.removeFromFavorites")}
        </ToastAction>
      ) : undefined,
    });
  }, []);
  const { isCastAvailable, isCasting, castDeviceName, castUiMode, castInitState, startCast, stopCast, loadMedia: castLoadMedia, toggleCastPlayPause } = useCast();
  const audioRef = useRef<HTMLAudioElement>(globalAudio);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const isPlayingRef = useRef(false);
  // v1.7.8: true while an Android Auto car is connected; the car then plays the sound.
  const carConnectedRef = useRef(false);
  const notifPermissionAsked = useRef(false);
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pendingCanplayRef = useRef<(() => void) | null>(null);
  const pendingClearCanplayRef = useRef<(() => void) | null>(null);
  const pendingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryCountRef = useRef(0);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pausedAtRef = useRef<number>(0);
  const currentStationRef = useRef<RadioStation | null>(null);
  const streamDeadRef = useRef(false); // true when the stream died (error/stalled beyond recovery)
  const reloadStreamRef = useRef<() => void>(() => {});
  const playRef = useRef<(s: RadioStation) => void>(() => {});
  const lastNativePushRef = useRef<{ id: string; isPlaying: boolean; t: number } | null>(null);
  const [state, setState] = useState<PlayerState>({
    currentStation: null,
    isPlaying: false,
    isBuffering: false,
    volume: 0.8,
    isFullScreen: false,
  });

  // isPlayingRef is now updated synchronously in play/pause handlers — no useEffect needed

  useEffect(() => {
    currentStationRef.current = state.currentStation;
  }, [state.currentStation]);

  // v1.3.5: Throttle native push to avoid recreating the foreground notification
  // on every state mutation (which previously cancelled user swipe-to-dismiss).
  const pushNative = useCallback((station: RadioStation | null, isPlaying: boolean) => {
    const id = station?.id ?? '';
    const last = lastNativePushRef.current;
    if (last && last.id === id && last.isPlaying === isPlaying && Date.now() - last.t < 800) {
      return;
    }
    lastNativePushRef.current = { id, isPlaying, t: Date.now() };
    notifyNativePlaybackState(station, isPlaying);
  }, []);


  const requestWakeLock = useCallback(async () => {
    // On a television the screen must be free to start its screensaver (OLED protection)
    if (!shouldKeepScreenOn(isTv())) return;
    if ('wakeLock' in navigator) {
      try {
        wakeLockRef.current = await navigator.wakeLock.request('screen');
      } catch {
        // WakeLock request failed
      }
    }
  }, []);

  const releaseWakeLock = useCallback(() => {
    if (wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }
  }, []);

  const startHeartbeat = useCallback(() => {
    if (heartbeatRef.current) return;
    heartbeatRef.current = setInterval(() => {
      const audio = audioRef.current;
      if (!isPlayingRef.current) return;

      // Skip heartbeat reload when playing a time-shift blob
      if (audio.src && audio.src.startsWith('blob:')) return;

      const isDead = (audio.paused && isPlayingRef.current) ||
        audio.networkState === 3 /* NETWORK_NO_SOURCE */ ||
        (audio.readyState < 2 && !audio.paused);

      if (isDead) {
        console.log("[RadioSphere] Heartbeat: stream appears dead (paused:", audio.paused,
          "networkState:", audio.networkState, "readyState:", audio.readyState, ")");
        reloadStreamRef.current();
      }
    }, 10000);
  }, [requestWakeLock]);

  const stopHeartbeat = useCallback(() => {
    if (heartbeatRef.current) {
      clearInterval(heartbeatRef.current);
      heartbeatRef.current = null;
    }
  }, []);

  // Reload stream completely (for dead stream recovery)
  const reloadStream = useCallback(() => {
    const audio = audioRef.current;
    const station = currentStationRef.current;
    if (!station || !station.streamUrl) return;
    if (retryCountRef.current >= 3) {
      console.warn("[RadioSphere] Max retries reached, giving up auto-reload");
      return;
    }
    retryCountRef.current += 1;
    console.log("[RadioSphere] Reloading stream (attempt", retryCountRef.current, "/ 3)");

    // Clean up pending listeners
    if (pendingCanplayRef.current) {
      audio.removeEventListener('canplay', pendingCanplayRef.current);
      pendingCanplayRef.current = null;
    }
    if (pendingClearCanplayRef.current) {
      audio.removeEventListener('canplay', pendingClearCanplayRef.current);
      pendingClearCanplayRef.current = null;
    }
    if (pendingTimeoutRef.current) {
      clearTimeout(pendingTimeoutRef.current);
      pendingTimeoutRef.current = null;
    }

    audio.pause();
    audio.removeAttribute('src');
    audio.load();

    setState(s => ({ ...s, isBuffering: true }));

    audio.src = station.streamUrl;
    audio.load();

    const onCanplay = () => {
      audio.play().then(() => {
        retryCountRef.current = 0;
        streamDeadRef.current = false;
        setState(s => ({ ...s, isPlaying: true, isBuffering: false }));
        if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
        startSilentLoop();
        startHeartbeat();
        requestWakeLock();
        if (station) {
          pushNative(station, true);
        }
        console.log("[RadioSphere] Stream reloaded successfully");
      }).catch(() => {
        setState(s => ({ ...s, isPlaying: false, isBuffering: false }));
      });
      audio.removeEventListener('canplay', onCanplay);
      pendingCanplayRef.current = null;
    };
    audio.addEventListener('canplay', onCanplay);
    pendingCanplayRef.current = onCanplay;

    const timeout = setTimeout(() => {
      audio.removeEventListener('canplay', onCanplay);
      pendingCanplayRef.current = null;
      if (audio.readyState < 3) {
        console.warn("[RadioSphere] Stream reload timeout");
        setState(s => ({ ...s, isBuffering: false }));
      }
    }, 15000);
    pendingTimeoutRef.current = timeout;

    const clearTimeoutOnCanplay = () => {
      clearTimeout(timeout);
      pendingTimeoutRef.current = null;
      audio.removeEventListener('canplay', clearTimeoutOnCanplay);
      pendingClearCanplayRef.current = null;
    };
    audio.addEventListener('canplay', clearTimeoutOnCanplay);
    pendingClearCanplayRef.current = clearTimeoutOnCanplay;
  }, [requestWakeLock, startHeartbeat]);

  // Keep ref in sync
  useEffect(() => {
    reloadStreamRef.current = reloadStream;
  }, [reloadStream]);

  const updateMediaSession = useCallback((station: RadioStation, playing: boolean) => {
    if (!('mediaSession' in navigator)) return;
    // Use the simplified station artwork when no logo — including Windows/Linux notifications.
    const artworkUrl = station.logo ? station.logo.replace('http://', 'https://') : stationPlaceholderPublicUrl;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: station.name,
      artist: "Radio Sphere",
      album: station.country || "Live",
      artwork: [{
        src: artworkUrl,
        sizes: station.logo ? '512x512' : '640x640',
        type: station.logo ? 'image/png' : 'image/webp',
      }],
    });
    navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
  }, []);

  // Shared play/pause handlers used by MediaSession + native MediaStyle notification
  const handlePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !audio.src) return;
    isPlayingRef.current = true;
    audio.play().catch(() => { isPlayingRef.current = false; });
    startSilentLoop();
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
    setState(s => {
      if (s.currentStation) {
        pushNative(s.currentStation, true);
        updateMediaSession(s.currentStation, true);
      }
      return { ...s, isPlaying: true };
    });
    requestWakeLock();
    startHeartbeat();
  }, [requestWakeLock, startHeartbeat, updateMediaSession]);

  const handlePause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    isPlayingRef.current = false;
    pausedAtRef.current = Date.now();
    audio.pause();
    stopSilentLoop();
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
    setState(s => {
      if (s.currentStation) {
        pushNative(s.currentStation, false);
        updateMediaSession(s.currentStation, false);
      }
      return { ...s, isPlaying: false };
    });
    releaseWakeLock();
    stopHeartbeat();
    // Cancel any scheduled retry timers (stalled/ended) to prevent auto-restart after intentional pause
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, [releaseWakeLock, stopHeartbeat, updateMediaSession]);

  // Register Media Session action handlers
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;

    navigator.mediaSession.setActionHandler('play', handlePlay);
    navigator.mediaSession.setActionHandler('pause', handlePause);
    navigator.mediaSession.setActionHandler('stop', handlePause);
    navigator.mediaSession.setActionHandler('seekbackward', null);
    navigator.mediaSession.setActionHandler('seekforward', null);
    navigator.mediaSession.setActionHandler('previoustrack', null);
    navigator.mediaSession.setActionHandler('nexttrack', null);

    return () => {
      navigator.mediaSession.setActionHandler('play', null);
      navigator.mediaSession.setActionHandler('pause', null);
      navigator.mediaSession.setActionHandler('stop', null);
      navigator.mediaSession.setActionHandler('seekbackward', null);
      navigator.mediaSession.setActionHandler('seekforward', null);
      navigator.mediaSession.setActionHandler('previoustrack', null);
      navigator.mediaSession.setActionHandler('nexttrack', null);
    };
  }, [handlePlay, handlePause]);

  // v2.2.9: Listen for MediaStyle notification toggle (native MediaPlaybackService)
  // v2.5.3: Listen for vehicleDisconnected (BT/USB disconnect → force pause + sync station)
  useEffect(() => {
    let mediaToggleRemove: (() => void) | null = null;
    let vehicleDisconnectRemove: (() => void) | null = null;
    const isNativeAndroid = !!(window as any).Capacitor?.isNativePlatform?.() &&
      (window as any).Capacitor?.getPlatform?.() === 'android';

    if (!isNativeAndroid) {
      return;
    }

    import('@/plugins/RadioAutoPlugin')
      .then(({ RadioAutoPlugin }) => {
        // Media toggle listener (notification play/pause)
        RadioAutoPlugin.addListener('mediaToggle', () => {
          console.log("[RadioSphere] mediaToggle event from native notification");
          if (isPlayingRef.current) {
            handlePause();
          } else {
            handlePlay();
          }
        }).then((listener: { remove: () => void }) => {
          mediaToggleRemove = () => listener.remove();
        });

        // Vehicle disconnect listener (BT/USB disconnection → silence + sync)
        RadioAutoPlugin.addListener('vehicleDisconnected', (data: any) => {
          console.log("[RadioSphere] vehicleDisconnected event — forcing silence", data);
          carConnectedRef.current = false;

          // Force local audio pause AND clear source to prevent any restart mechanism
          const audio = audioRef.current;
          audio.pause();
          audio.removeAttribute('src');
          audio.load();
          stopSilentLoop();
          isPlayingRef.current = false;
          pausedAtRef.current = Date.now();
          if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';

          // Cancel any retry timers to prevent auto-restart
          if (retryTimerRef.current) {
            clearTimeout(retryTimerRef.current);
            retryTimerRef.current = null;
          }

          // Sync station metadata from native if provided
          if (data?.stationId && data?.name && data?.streamUrl) {
            const syncedStation: RadioStation = {
              id: data.stationId,
              name: data.name,
              logo: data.logo || '',
              streamUrl: data.streamUrl,
              tags: data.tags ? data.tags.split(',') : [],
              country: data.country || '',
              countryCode: '',
              language: '',
              codec: '',
              bitrate: 0,
              votes: 0,
              homepage: '',
            };
            currentStationRef.current = syncedStation;
            setState(s => ({
              ...s,
              currentStation: syncedStation,
              isPlaying: false,
              isBuffering: false,
            }));
            updateMediaSession(syncedStation, false);
            pushNative(syncedStation, false);
            console.log("[RadioSphere] Station synced from vehicle:", syncedStation.name);
          } else {
            // No station data, just force pause state
            setState(s => ({ ...s, isPlaying: false, isBuffering: false }));
            pushNative(null, false);
          }

          releaseWakeLock();
          stopHeartbeat();
        }).then((listener: { remove: () => void }) => {
          vehicleDisconnectRemove = () => listener.remove();
        });

        // v1.3.5: Unified media command listener — system shade / lock-screen / steering wheel.
        // In mirror mode the native service forwards every transport-control here so the
        // WebView <audio> stays the single source of truth (avoids dual playback).
        RadioAutoPlugin.addListener('mediaCommand', async (data: any) => {
          const command = data?.command as string;
          console.log("[RadioSphere] mediaCommand from native:", command);
          if (command === 'play') {
            handlePlay();
          } else if (command === 'pause') {
            handlePause();
          } else if (command === 'next' || command === 'previous') {
            const { getNativeMediaQueue } = await import('@/lib/nativeMediaQueue');
            const queue = getNativeMediaQueue();
            if (!queue.length) {
              console.warn("[RadioSphere] mediaCommand", command, "ignored: empty queue");
              return;
            }
            const currentId = currentStationRef.current?.id;
            let idx = queue.findIndex(s => s.id === currentId);
            if (idx < 0) idx = command === 'next' ? -1 : queue.length;
            const nextIdx = command === 'next'
              ? (idx + 1) % queue.length
              : (idx - 1 + queue.length) % queue.length;
            playRef.current(queue[nextIdx]);
          } else if (command === 'dismiss') {
            // User swiped the notification → close the app (expected UX).
            try {
              const audio = audioRef.current;
              audio.pause();
              audio.removeAttribute('src');
              audio.load();
            } catch {}
            stopSilentLoop();
            stopHeartbeat();
            isPlayingRef.current = false;
            try {
              const { App } = await import('@capacitor/app');
              await App.exitApp();
            } catch {
              window.close();
            }
          }
        }).then((listener: { remove: () => void }) => {
          const prev = vehicleDisconnectRemove;
          vehicleDisconnectRemove = () => { try { prev?.(); } catch {} listener.remove(); };
        });

        // v1.7.8: a page opened after the car connected missed the event; ask once.
        RadioAutoPlugin.getCarState()
          .then((r: { connected: boolean }) => { if (r?.connected) carConnectedRef.current = true; })
          .catch(() => {});

        // v1.4.x: Android Auto connection — release WebView <audio> and delegate to native.
        RadioAutoPlugin.addListener('androidAutoConnection', (data: any) => {
          const connected = !!data?.connected;
          carConnectedRef.current = connected;
          console.log('[RadioSphere] androidAutoConnection:', connected);
          if (connected) {
            try {
              const audio = audioRef.current;
              audio.pause();
              audio.removeAttribute('src');
              audio.load();
            } catch {}
            stopSilentLoop();
            stopHeartbeat();
            // If a station was playing, hand it off to ExoPlayer natively.
            const st = currentStationRef.current;
            if (st && isPlayingRef.current) {
              playStationNative(st);
            }
            isPlayingRef.current = false;
          }
        }).then((listener: { remove: () => void }) => {
          const prev = vehicleDisconnectRemove;
          vehicleDisconnectRemove = () => { try { prev?.(); } catch {} listener.remove(); };
        });
      })
      .catch(() => {});

    return () => {
      if (mediaToggleRemove) mediaToggleRemove();
      if (vehicleDisconnectRemove) vehicleDisconnectRemove();
    };
  }, [handlePlay, handlePause, updateMediaSession, releaseWakeLock, stopHeartbeat]);

  useEffect(() => {
    const audio = audioRef.current;
    audio.volume = state.volume;

    const handleError = () => {
      if (audio.src && audio.src.startsWith('blob:')) {
        console.warn("[RadioSphere] Blob playback error ignored (time-shift), StreamBuffer will handle recovery");
        return;
      }
      streamDeadRef.current = true;
      console.warn("[RadioSphere] Stream error — marking stream as dead");
      setState(s => ({ ...s, isPlaying: false }));
      stopSilentLoop();
      stopHeartbeat();
      pushNative(null, false);
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'none';
      notifyStreamDead(currentStationRef.current);
    };
    audio.addEventListener("error", handleError);

    const handleStalled = () => {
      if (!isPlayingRef.current) return;
      if (audio.src && audio.src.startsWith('blob:')) return;
      if (Date.now() - pausedAtRef.current < 3000) return; // recent intentional pause, ignore
      console.log("[RadioSphere] Stream stalled, scheduling reload in 2s");
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      retryTimerRef.current = setTimeout(() => {
        if (isPlayingRef.current && Date.now() - pausedAtRef.current >= 3000 && (audio.readyState < 2 || audio.networkState === 3)) {
          reloadStreamRef.current();
        }
      }, 2000);
    };
    const handleEnded = () => {
      if (!isPlayingRef.current) return;
      if (audio.src && audio.src.startsWith('blob:')) return;
      if (Date.now() - pausedAtRef.current < 3000) return; // recent intentional pause, ignore
      console.log("[RadioSphere] Stream ended, reloading in 2s");
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      retryTimerRef.current = setTimeout(() => {
        if (Date.now() - pausedAtRef.current >= 3000) {
          reloadStreamRef.current();
        }
      }, 2000);
    };
    audio.addEventListener("stalled", handleStalled);
    audio.addEventListener("ended", handleEnded);

    const keepAlive = () => {
      if (document.visibilityState === 'visible') {
        setTimeout(() => {
          // v1.3.5: 8s window so a pause coming from the native notification or
          // lock-screen isn't fought back by visibility-driven auto-resume.
          const recentPause = Date.now() - pausedAtRef.current < 8000;
          if (isPlayingRef.current && !recentPause) {
            audio.play().catch(() => {});
            startSilentLoop();
            requestWakeLock();
            if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
          }
        }, 500);
      }
    };
    document.addEventListener('visibilitychange', keepAlive);

    return () => {
      audio.removeEventListener("error", handleError);
      audio.removeEventListener("stalled", handleStalled);
      audio.removeEventListener("ended", handleEnded);
      document.removeEventListener('visibilitychange', keepAlive);
      stopHeartbeat();
      releaseWakeLock();
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const play = useCallback(async (station: RadioStation) => {
    try {
      if (!station.streamUrl) {
        console.error('[RadioSphere] Cannot play station with no stream URL.');
        toast({ title: t("player.error"), description: t("player.streamUnavailable"), variant: "destructive" });
        return;
      }

      // Content firewall: refuse to play any station matching the blocklist.
      if (!isStationSafe(station)) {
        toast({ title: t("player.error"), description: t("player.streamUnavailable"), variant: "destructive" });
        return;
      }

      // --- CASTING MODE: Bypass local audio completely ---
      if (isCasting) {
        console.log("[RadioSphere] Cast is active, playing only on TV");
        const audio = audioRef.current;
        audio.pause();
        stopSilentLoop();
        stopHeartbeat();

        retryCountRef.current = 0;
        isPlayingRef.current = true;
        setState(s => ({ ...s, currentStation: station, isBuffering: false, isPlaying: true }));

        const secureLogo = station.logo?.replace('http://', 'https://');
        updateMediaSession({ ...station, logo: secureLogo }, true);
        pushNative(station, true);

        onStationPlay?.(station);
        reportStationClick(station.id);
        requestWakeLock();

        castLoadMedia(station);
        return; // CRUCIAL: Stop execution here to prevent local streaming
      }

      // --- CAR MODE (v1.7.8): the car plays the sound and shows the station ---
      if (playTarget({ casting: isCasting, carConnected: carConnectedRef.current }) === "car") {
        console.log("[RadioSphere] Car connected, playing through Android Auto");
        const pageAudio = audioRef.current;
        pageAudio.pause();
        pageAudio.removeAttribute('src');
        pageAudio.load();
        stopSilentLoop();
        stopHeartbeat();
        retryCountRef.current = 0;
        streamDeadRef.current = false;
        isPlayingRef.current = false;
        setState(s => ({ ...s, currentStation: station, isBuffering: false, isPlaying: true }));
        playStationNative(station);
        onStationPlay?.(station);
        reportStationClick(station.id);
        return;
      }

      // --- LOCAL PLAYBACK MODE ---
      const audio = audioRef.current;

      // --- Cleanup previous pending listeners/timeouts ---
      if (pendingCanplayRef.current) {
        audio.removeEventListener('canplay', pendingCanplayRef.current);
        pendingCanplayRef.current = null;
      }
      if (pendingClearCanplayRef.current) {
        audio.removeEventListener('canplay', pendingClearCanplayRef.current);
        pendingClearCanplayRef.current = null;
      }
      if (pendingTimeoutRef.current) {
        clearTimeout(pendingTimeoutRef.current);
        pendingTimeoutRef.current = null;
      }

      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      stopSilentLoop();
      stopHeartbeat();
      releaseWakeLock();
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'none';

      retryCountRef.current = 0;
      streamDeadRef.current = false;
      isPlayingRef.current = false;
      setState(s => ({ ...s, currentStation: station, isBuffering: true, isPlaying: false }));
      const secureLogo = station.logo?.replace('http://', 'https://');
      updateMediaSession({ ...station, logo: secureLogo }, true);

      if ('vibrate' in navigator) navigator.vibrate(10);
      audio.src = station.streamUrl;
      audio.load();

      const startPlayback = () => {
        audio.play()
          .then(() => {
            if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
            isPlayingRef.current = true;
            setState(s => ({ ...s, isPlaying: true, isBuffering: false }));
            pushNative(station, true);
            startSilentLoop();
            startHeartbeat();
            pushNative(station, true);
          })
          .catch((e) => {
            console.error("[RadioSphere] Playback failed", e);
            pushNative(null, false);
            stopSilentLoop();
            stopHeartbeat();
            releaseWakeLock();
            if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'none';
            isPlayingRef.current = false;
            setState(s => ({ ...s, isPlaying: false, isBuffering: false }));
            if (e?.name === "NotSupportedError") {
              notifyStreamDead(station);
            } else {
              toast({ title: t("player.streamError"), description: t("player.streamErrorDesc"), variant: "destructive" });
            }
          });
        audio.removeEventListener('canplay', startPlayback);
        pendingCanplayRef.current = null;
      };
      audio.addEventListener('canplay', startPlayback);
      pendingCanplayRef.current = startPlayback;

      const timeout = setTimeout(() => {
        audio.removeEventListener('canplay', startPlayback);
        pendingCanplayRef.current = null;
        pendingTimeoutRef.current = null;
        if (audio.readyState < 3) {
          console.warn("[RadioSphere] Stream timeout — no canplay after 15s");
          audio.pause();
          audio.removeAttribute('src');
          pushNative(null, false);
          if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'none';
          setState(s => ({ ...s, isPlaying: false, isBuffering: false }));
          notifyStreamDead(station);
        }
      }, 15000);
      pendingTimeoutRef.current = timeout;

      const clearTimeoutOnCanplay = () => {
        clearTimeout(timeout);
        pendingTimeoutRef.current = null;
        audio.removeEventListener('canplay', clearTimeoutOnCanplay);
        pendingClearCanplayRef.current = null;
      };
      audio.addEventListener('canplay', clearTimeoutOnCanplay);
      pendingClearCanplayRef.current = clearTimeoutOnCanplay;

      onStationPlay?.(station);
      reportStationClick(station.id);
      requestWakeLock();

    } catch (e) {
      console.error("[RadioSphere] Unexpected error in play()", e);
      setState(s => ({ ...s, isPlaying: false, isBuffering: false }));
      toast({ title: t("player.unexpectedError"), description: t("player.unexpectedErrorDesc"), variant: "destructive" });
    }
  }, [onStationPlay, requestWakeLock, releaseWakeLock, updateMediaSession, startHeartbeat, stopHeartbeat, isCasting, castLoadMedia, notifyStreamDead]);

  // v1.3.5: Keep a stable ref so native event handlers can call play() without re-subscribing.
  useEffect(() => { playRef.current = play; }, [play]);


  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!state.currentStation) return;

    if (isCasting) {
      // When casting: only control Chromecast, don't touch local audio
      toggleCastPlayPause();
      if (state.isPlaying) {
        pushNative(state.currentStation, false);
        if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
        setState(s => ({ ...s, isPlaying: false }));
        updateMediaSession(state.currentStation, false);
      } else {
        pushNative(state.currentStation, true);
        if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
        setState(s => ({ ...s, isPlaying: true }));
        updateMediaSession(state.currentStation, true);
      }
      return;
    }

    if (state.isPlaying) {
      isPlayingRef.current = false;
      pausedAtRef.current = Date.now();
      audio.pause();
      stopSilentLoop();
      stopHeartbeat();
      releaseWakeLock();
      retryCountRef.current = 0;
      pushNative(state.currentStation, false);
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
      setState(s => ({ ...s, isPlaying: false }));
      updateMediaSession(state.currentStation, false);
    } else {
      // Detect if the audio element is in a dead/error state and needs a hard reset
      const audioDead = streamDeadRef.current ||
        audio.error !== null ||
        audio.networkState === 3 /* NETWORK_NO_SOURCE */ ||
        (!audio.src || audio.src === '') ||
        (audio.readyState === 0 && audio.networkState !== 2);

      if (audioDead) {
        console.log("[RadioSphere] togglePlay: stream is dead/broken, performing hard reset");
        // Reset retry counter so reloadStream gets fresh attempts
        retryCountRef.current = 0;
        streamDeadRef.current = false;
        reloadStream();
      } else {
        audio.play().then(() => {
          if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
          retryCountRef.current = 0;
          streamDeadRef.current = false;
          isPlayingRef.current = true;
          setState(s => ({ ...s, isPlaying: true }));
          startSilentLoop();
          startHeartbeat();
          requestWakeLock();
          pushNative(state.currentStation!, true);
          updateMediaSession(state.currentStation!, true);
        }).catch(() => {
          console.log("[RadioSphere] togglePlay: play() failed, performing hard reset");
          retryCountRef.current = 0;
          streamDeadRef.current = false;
          reloadStream();
        });
      }
    }
  }, [state.isPlaying, state.currentStation, releaseWakeLock, requestWakeLock, updateMediaSession, startHeartbeat, stopHeartbeat, reloadStream, isCasting, toggleCastPlayPause]);

  const setVolume = useCallback((v: number) => {
    if (audioRef.current) audioRef.current.volume = v;
    setState(s => ({ ...s, volume: v }));
  }, []);

  // Auto-push media to Chromecast when session starts or station changes
  // Also pause/resume local audio on Cast connect/disconnect
  const lastCastStationIdRef = useRef<string | null>(null);
  const wasCastingRef = useRef(false);
  useEffect(() => {
    const audio = audioRef.current;

    if (isCasting && !wasCastingRef.current) {
      // Cast just connected → pause local audio
      console.log("[RadioSphere] Cast connected — pausing local audio");
      audio.pause();
      stopSilentLoop();
      stopHeartbeat();
    } else if (!isCasting && wasCastingRef.current) {
      // Cast just disconnected → resume local audio if we were playing
      console.log("[RadioSphere] Cast disconnected — resuming local audio");
      if (state.isPlaying && state.currentStation) {
        // Use reloadStreamRef to completely re-init the local HTMLAudioElement 
        // since we bypassed its loading while casting!
        reloadStreamRef.current();
      }
    }
    wasCastingRef.current = isCasting;

    if (isCasting && state.currentStation) {
      // Guard: don't re-push the same station
      if (lastCastStationIdRef.current !== state.currentStation.id) {
        lastCastStationIdRef.current = state.currentStation.id;
        castLoadMedia(state.currentStation);
      }
    }
    if (!isCasting) {
      lastCastStationIdRef.current = null;
    }
  }, [isCasting, state.currentStation, state.isPlaying, castLoadMedia]);

  const openFullScreen = useCallback(() => setState(s => ({ ...s, isFullScreen: true })), []);
  const closeFullScreen = useCallback(() => setState(s => ({ ...s, isFullScreen: false })), []);

  return (
    <PlayerContext.Provider value={{ ...state, play, togglePlay, setVolume, openFullScreen, closeFullScreen, isCastAvailable, isCasting, castDeviceName, castUiMode, castInitState, startCast, stopCast }}>
      {children}
    </PlayerContext.Provider>
  );
}
