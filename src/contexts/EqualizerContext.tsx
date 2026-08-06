import { createContext, useContext, useState, useCallback, useEffect, useRef, type ReactNode } from "react";
import { usePremium } from "@/contexts/PremiumContext";
import { globalAudio } from "@/contexts/PlayerContext";
import { toast } from "@/hooks/use-toast";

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
let filterNodes: BiquadFilterNode[] | null = null;

function readStored(): EqualizerSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed.enabled === "boolean" && parsed.gains) {
        return { enabled: parsed.enabled, gains: { ...defaultGains(), ...parsed.gains } };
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

function initAudioChain(): { success: boolean; error?: string } {
  if (audioContext && mediaSource && filterNodes && masterGain) {
    return { success: true };
  }

  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    audioContext = ctx;

    // Attempt CORS-aware source creation. If the stream is cross-origin and
    // lacks CORS headers, this will still create the node but output silence.
    // We do not set crossOrigin permanently to avoid breaking streams that
    // cannot serve CORS headers.
    const source = ctx.createMediaElementSource(globalAudio);
    mediaSource = source;

    // Build filter chain: source -> f0 -> f1 -> ... -> f7 -> masterGain -> destination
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
    masterGain.connect(ctx.destination);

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

export function EqualizerProvider({ children }: { children: ReactNode }) {
  const { isPremium } = usePremium();
  const [settings, setSettings] = useState<EqualizerSettings>(readStored);
  const [isAvailable, setIsAvailable] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const initAttemptedRef = useRef(false);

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

  // Try to initialize the audio chain when the equalizer is enabled and premium is active
  useEffect(() => {
    if (!isPremium || !settings.enabled || initAttemptedRef.current) return;
    initAttemptedRef.current = true;

    const result = initAudioChain();
    if (!result.success) {
      setIsAvailable(false);
      setError(result.error || "Init failed");
      toast({
        title: "Égaliseur indisponible",
        description: "Cette station ne permet pas le traitement audio (CORS). La lecture continue normalement.",
        variant: "destructive",
      });
      return;
    }

    resumeAudioContext();
  }, [isPremium, settings.enabled]);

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
