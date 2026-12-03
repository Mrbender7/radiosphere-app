import { createContext, useContext, useState, useCallback, useEffect, useRef, type ReactNode } from "react";
import { usePremium } from "@/contexts/PremiumContext";
import { globalAudio } from "@/contexts/PlayerContext";
import { toast } from "@/hooks/use-toast";
import { useTranslation } from "@/contexts/LanguageContext";
import { equalizerStep, startupSettings } from "@/lib/equalizerActivation";

const STORAGE_KEY = "radiosphere_equalizer";
const BANDS = [60, 170, 310, 600, 1000, 3000, 6000, 12000] as const;
const DEFAULT_GAIN = 0;
const MIN_GAIN = -12;
const MAX_GAIN = 12;
const Q = 1.4;

export type EqualizerBand = typeof BANDS[number];

interface EqualizerSettings {
  enabled: boolean;
  gains: Record<EqualizerBand, number>;
}

interface EqualizerContextType {
  isAvailable: boolean;
  isEnabled: boolean;
  gains: Record<EqualizerBand, number>;
  minGain: number;
  maxGain: number;
  bands: readonly EqualizerBand[];
  setEnabled: (enabled: boolean) => void;
  setGain: (band: EqualizerBand, gain: number) => void;
  reset: () => void;
  error: string | null;
}

const EqualizerContext = createContext<EqualizerContextType | undefined>(undefined);

// Web Audio nodes are created lazily and shared globally because
// createMediaElementSource can only be called once per HTMLMediaElement.
let audioContext: AudioContext | null = null;
let mediaSource: MediaElementAudioSourceNode | null = null;
let masterGain: GainNode | null = null;
let analyser: AnalyserNode | null = null;
let filterNodes: BiquadFilterNode[] | null = null;

function readStored(): EqualizerSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed.enabled === "boolean" && parsed.gains) {
        return startupSettings({ enabled: parsed.enabled, gains: { ...defaultGains(), ...parsed.gains } });
      }
    }
  } catch {}
  return { enabled: false, gains: defaultGains() };
}

function defaultGains(): Record<EqualizerBand, number> {
  return BANDS.reduce((acc, band) => {
    acc[band] = DEFAULT_GAIN;
    return acc;
  }, {} as Record<EqualizerBand, number>);
}

function writeStored(settings: EqualizerSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {}
}

/**
 * A cross-origin media resource loaded WITHOUT CORS approval makes
 * MediaElementAudioSourceNode output pure silence. So before touching the
 * audio element we verify the stream actually serves CORS headers.
 */
async function streamSupportsCors(url: string): Promise<boolean> {
  if (!url || url.startsWith("data:") || url.startsWith("blob:")) return false;
  try {
    if (new URL(url, window.location.href).origin === window.location.origin) return true;
  } catch {
    return false;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, {
      method: "GET",
      mode: "cors",
      headers: { Range: "bytes=0-1" },
      signal: controller.signal,
    });
    // Cancel the body immediately, we only needed the headers.
    try { await res.body?.cancel(); } catch {}
    return res.ok || res.status === 206 || res.status === 200;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** Reload the current stream so the new crossOrigin policy takes effect. */
function reloadCurrentStream() {
  const src = globalAudio.src;
  if (!src) return;
  const wasPlaying = !globalAudio.paused;
  globalAudio.load();
  if (wasPlaying) {
    globalAudio.play().catch(() => {});
  }
}

function initAudioChain(): { success: boolean; error?: string } {
  if (audioContext && mediaSource && filterNodes && masterGain) {
    return { success: true };
  }

  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    audioContext = ctx;

    const source = ctx.createMediaElementSource(globalAudio);
    mediaSource = source;

    // source -> f0 -> ... -> f7 -> masterGain -> analyser -> destination
    let previousNode: AudioNode = source;
    filterNodes = BANDS.map((freq) => {
      const filter = ctx.createBiquadFilter();
      filter.type = "peaking";
      filter.frequency.value = freq;
      filter.Q.value = Q;
      filter.gain.value = DEFAULT_GAIN;
      previousNode.connect(filter);
      previousNode = filter;
      return filter;
    });

    masterGain = ctx.createGain();
    masterGain.gain.value = 1;
    previousNode.connect(masterGain);

    analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    masterGain.connect(analyser);
    analyser.connect(ctx.destination);

    return { success: true };
  } catch (err) {
    console.error("[Equalizer] Failed to initialize audio chain:", err);
    return { success: false, error: String(err) };
  }
}

async function resumeAudioContext() {
  if (audioContext && audioContext.state === "suspended") {
    try {
      await audioContext.resume();
    } catch {
      // ignore
    }
  }
}

/** Returns true if the graph actually carries a signal (non-silent). */
async function detectSignal(timeoutMs = 4000): Promise<boolean> {
  if (!analyser) return false;
  const buffer = new Uint8Array(analyser.fftSize);
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (globalAudio.paused) return true; // nothing to measure, don't punish
    analyser.getByteTimeDomainData(buffer);
    for (let i = 0; i < buffer.length; i++) {
      if (Math.abs(buffer[i] - 128) > 2) return true;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

/** The stream the audio element is playing, or "" when no station has started. */
function playingStream(): string {
  if (globalAudio.paused) return "";
  const src = globalAudio.currentSrc || globalAudio.src;
  // A replayed recording (blob) cannot be probed: keep waiting for the live stream.
  if (!src || src === window.location.href || src.startsWith("blob:") || src.startsWith("data:")) return "";
  return src;
}

export function EqualizerProvider({ children }: { children: ReactNode }) {
  const { isPremium } = usePremium();
  const { t } = useTranslation();
  const tRef = useRef(t);
  tRef.current = t;
  const [settings, setSettings] = useState<EqualizerSettings>(readStored);
  const [isAvailable, setIsAvailable] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [streamSrc, setStreamSrc] = useState(playingStream);

  // The equalizer follows the station: each new stream gets a fresh try.
  useEffect(() => {
    const onPlaying = () => {
      const src = playingStream();
      if (src) setStreamSrc(src);
    };
    globalAudio.addEventListener("playing", onPlaying);
    return () => globalAudio.removeEventListener("playing", onPlaying);
  }, []);

  const notify = useCallback((key: string) => {
    const description = tRef.current(key);
    setIsAvailable(false);
    setError(description);
    toast({ title: tRef.current("equalizer.toastTitle"), description, variant: "destructive" });
  }, []);

  /** The device itself cannot run the equalizer: switch it off for good. */
  const disableAfterFailure = useCallback((key: string) => {
    setSettings((prev) => {
      const next = { ...prev, enabled: false };
      writeStored(next);
      return next;
    });
    notify(key);
  }, [notify]);

  // Apply gains to filters whenever settings change
  useEffect(() => {
    if (!filterNodes) return;
    filterNodes.forEach((filter, index) => {
      const freq = BANDS[index];
      const targetGain = settings.enabled ? settings.gains[freq] : DEFAULT_GAIN;
      try {
        filter.gain.setTargetAtTime(targetGain, audioContext!.currentTime, 0.05);
      } catch {
        filter.gain.value = targetGain;
      }
    });
  }, [settings]);

  // Activate the audio chain once a station plays and its stream is CORS-capable
  useEffect(() => {
    const step = equalizerStep({
      premium: isPremium,
      enabled: settings.enabled,
      hasStream: !!streamSrc,
      chainReady: !!audioContext,
    });
    if (step === "idle" || step === "wait") return;

    // A new station (or the switch moved back on): forget the previous station's refusal.
    setIsAvailable(true);
    setError(null);

    if (step === "resume") {
      resumeAudioContext();
      return;
    }

    let cancelled = false;

    (async () => {
      const corsOk = await streamSupportsCors(streamSrc);
      if (cancelled) return;
      if (!corsOk) {
        // This station only: the choice stays saved and the next station tries again.
        notify("equalizer.errStation");
        return;
      }

      // The element must be CORS-clean BEFORE the source node is created,
      // otherwise the Web Audio graph outputs silence.
      globalAudio.crossOrigin = "anonymous";
      reloadCurrentStream();

      const result = initAudioChain();
      if (!result.success) {
        globalAudio.crossOrigin = null;
        reloadCurrentStream();
        disableAfterFailure("equalizer.errEngine");
        return;
      }

      await resumeAudioContext();

      // Safety net: if the graph turns out silent anyway, restore playback.
      const hasSignal = await detectSignal();
      if (cancelled || hasSignal) return;

      globalAudio.crossOrigin = null;
      reloadCurrentStream();
      disableAfterFailure("equalizer.errSilent");
    })();

    return () => {
      cancelled = true;
    };
  }, [isPremium, settings.enabled, streamSrc, notify, disableAfterFailure]);

  // Resume context on user interaction (mobile browsers often suspend it)
  useEffect(() => {
    if (!settings.enabled || !isPremium) return;

    const resume = () => resumeAudioContext();
    window.addEventListener("click", resume, { passive: true });
    window.addEventListener("touchstart", resume, { passive: true });
    return () => {
      window.removeEventListener("click", resume);
      window.removeEventListener("touchstart", resume);
    };
  }, [settings.enabled, isPremium]);

  const setEnabled = useCallback((enabled: boolean) => {
    if (enabled) {
      setIsAvailable(true);
      setError(null);
    }
    setSettings((prev) => {
      const next = { ...prev, enabled };
      writeStored(next);
      return next;
    });
  }, []);

  const setGain = useCallback((band: EqualizerBand, gain: number) => {
    const clamped = Math.max(MIN_GAIN, Math.min(MAX_GAIN, gain));
    setSettings((prev) => {
      const next = { ...prev, gains: { ...prev.gains, [band]: clamped } };
      writeStored(next);
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    setSettings((prev) => {
      const next = { ...prev, gains: defaultGains() };
      writeStored(next);
      return next;
    });
  }, []);

  const value: EqualizerContextType = {
    isAvailable,
    isEnabled: isPremium && settings.enabled,
    gains: settings.gains,
    minGain: MIN_GAIN,
    maxGain: MAX_GAIN,
    bands: BANDS,
    setEnabled,
    setGain,
    reset,
    error,
  };

  return <EqualizerContext.Provider value={value}>{children}</EqualizerContext.Provider>;
}

export function useEqualizer() {
  const ctx = useContext(EqualizerContext);
  if (!ctx) throw new Error("useEqualizer must be used within EqualizerProvider");
  return ctx;
}
