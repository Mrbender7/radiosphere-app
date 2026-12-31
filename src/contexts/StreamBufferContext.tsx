import React, { createContext, useContext, useState, useRef, useCallback, useEffect } from "react";
import { usePlayer } from "@/contexts/PlayerContext";
import { globalAudio } from "@/contexts/PlayerContext";
import { usePremium } from "@/contexts/PremiumContext";
import { useTranslation } from "@/contexts/LanguageContext";
import { toast } from "sonner";

interface TimestampedChunk {
  data: Uint8Array;
  time: number;
  byteOffset: number;
}

interface RecordingResult {
  blob: Blob;
  fileName: string;
}

interface StreamBufferContextType {
  bufferSeconds: number;
  isRecording: boolean;
  recordingDuration: number;
  isLive: boolean;
  canSeekBack: boolean;
  bufferAvailable: boolean;
  recordingAvailable: boolean;
  currentSeekOffsetSeconds: number;
  maxSeekSeconds: number;
  maxRecordingSeconds: number;
  completedRecording: RecordingResult | null;
  consumeRecording: () => void;
  startRecording: () => void;
  stopRecording: () => Promise<{ blob: Blob; fileName: string } | null>;
  seekBack: (seconds: number) => void;
  returnToLive: () => void;
}

const StreamBufferContext = createContext<StreamBufferContextType | null>(null);

export function useStreamBuffer() {
  const ctx = useContext(StreamBufferContext);
  if (!ctx) throw new Error("useStreamBuffer must be inside StreamBufferProvider");
  return ctx;
}

const STANDARD_SEEK_LIMIT = 60;
const STANDARD_RECORDING_LIMIT = 60;
const PREMIUM_SEEK_LIMIT = 300;
const PREMIUM_RECORDING_LIMIT = 1800;
const STANDARD_BUFFER_BYTES = 60 * 20 * 1024;
const PREMIUM_BUFFER_BYTES = 5 * 60 * 20 * 1024;
// Bound recording memory independently of the rolling rewind buffer.
const MAX_RECORDING_BYTES = 128 * 1024 * 1024;

export function StreamBufferProvider({ children }: { children: React.ReactNode }) {
  const { currentStation, isPlaying } = usePlayer();
  const { isPremium } = usePremium();
  const { t } = useTranslation();

  const maxSeekSeconds = isPremium ? PREMIUM_SEEK_LIMIT : STANDARD_SEEK_LIMIT;
  const maxRecordingSeconds = isPremium ? PREMIUM_RECORDING_LIMIT : STANDARD_RECORDING_LIMIT;
  const maxBufferBytes = isPremium ? PREMIUM_BUFFER_BYTES : STANDARD_BUFFER_BYTES;
  const maxBufferDuration = isPremium ? PREMIUM_SEEK_LIMIT : STANDARD_SEEK_LIMIT;

  const chunksRef = useRef<TimestampedChunk[]>([]);
  const totalBytesRef = useRef(0);
  const cumulativeBytesRef = useRef(0);
  const recordingChunksRef = useRef<Uint8Array[]>([]);
  const recordingBytesRef = useRef(0);
  const recordingDeadlineRef = useRef<number | null>(null);
  const finishRecordingRef = useRef<() => void>(() => {});
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const seekBlobUrlRef = useRef<string | null>(null);
  const stationIdRef = useRef<string | null>(null);
  const fetchControllerRef = useRef<AbortController | null>(null);
  const bufferAvailableRef = useRef(false);
  const detectedMimeRef = useRef("audio/mpeg");

  const [completedRecording, setCompletedRecording] = useState<RecordingResult | null>(null);
  const consumeRecording = useCallback(() => setCompletedRecording(null), []);
  const [bufferSeconds, setBufferSeconds] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [isLive, setIsLive] = useState(true);
  const [bufferAvailable, setBufferAvailable] = useState(false);
  const [recordingAvailable, setRecordingAvailable] = useState(false);
  const [currentSeekOffsetSeconds, setCurrentSeekOffsetSeconds] = useState(0);

  const clearBuffer = useCallback(() => {
    chunksRef.current = [];
    totalBytesRef.current = 0;
    cumulativeBytesRef.current = 0;
    setBufferSeconds(0);
    setIsRecording(false);
    setRecordingDuration(0);
    setIsLive(true);
    setCurrentSeekOffsetSeconds(0);
    setBufferAvailable(false);
    recordingChunksRef.current = [];
    recordingBytesRef.current = 0;
    recordingDeadlineRef.current = null;
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    bufferAvailableRef.current = false;
    if (seekBlobUrlRef.current) {
      URL.revokeObjectURL(seekBlobUrlRef.current);
      seekBlobUrlRef.current = null;
    }
  }, []);

  const trimBuffer = useCallback(() => {
    while (totalBytesRef.current > maxBufferBytes && chunksRef.current.length > 0) {
      const removed = chunksRef.current.shift()!;
      totalBytesRef.current -= removed.data.byteLength;
    }
  }, [maxBufferBytes]);

  const updateBufferSeconds = useCallback(() => {
    const chunks = chunksRef.current;
    if (chunks.length < 2) {
      setBufferSeconds(0);
      return;
    }
    const duration = (chunks[chunks.length - 1].time - chunks[0].time) / 1000;
    setBufferSeconds(Math.min(duration, maxBufferDuration));
  }, [maxBufferDuration]);

  const stopFetch = useCallback(() => {
    if (fetchControllerRef.current) {
      fetchControllerRef.current.abort();
      fetchControllerRef.current = null;
    }
  }, []);

  const startFetch = useCallback(async (streamUrl: string) => {
    stopFetch();
    const controller = new AbortController();
    fetchControllerRef.current = controller;

    console.log("[StreamBuffer] Connexion directe au flux (pas de proxy) :", streamUrl);

    try {
      const response = await fetch(streamUrl, {
        signal: controller.signal,
        headers: { 'Accept': '*/*' },
      });

      if (!response.ok || !response.body) {
        console.error("[StreamBuffer] Échec du fetch direct. Status:", response.status);
        setBufferAvailable(false);
        setRecordingAvailable(false);
        return;
      }

      const contentType = response.headers.get('Content-Type') || 'audio/mpeg';
      detectedMimeRef.current = contentType.split(';')[0].trim();
      console.log("[StreamBuffer] Flux connecté. MIME:", detectedMimeRef.current);

      const reader = response.body.getReader();

      const readLoop = async () => {
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done || controller.signal.aborted) break;
            if (!value || value.byteLength === 0) continue;

            const chunk: TimestampedChunk = {
              data: value,
              time: Date.now(),
              byteOffset: cumulativeBytesRef.current,
            };
            if (recordingDeadlineRef.current !== null) {
              if (Date.now() >= recordingDeadlineRef.current || recordingBytesRef.current + value.byteLength > MAX_RECORDING_BYTES) {
                finishRecordingRef.current();
              } else {
                recordingChunksRef.current.push(value);
                recordingBytesRef.current += value.byteLength;
              }
            }
            cumulativeBytesRef.current += value.byteLength;
            chunksRef.current.push(chunk);
            totalBytesRef.current += value.byteLength;

            if (!bufferAvailableRef.current) {
              bufferAvailableRef.current = true;
              setBufferAvailable(true);
            }

            trimBuffer();
            updateBufferSeconds();
          }
        } catch (err: any) {
          // On ignore les erreurs d'annulation normales
        }
      };
      readLoop();
    } catch (e: any) {
      if (e.name !== 'AbortError') {
        console.error("[StreamBuffer] Erreur lors du fetch direct :", e);
      }
      setBufferAvailable(false);
      setRecordingAvailable(false);
    }
  }, [stopFetch, trimBuffer, updateBufferSeconds]);

  // Surveillance de la station pour lancer le fetch
  useEffect(() => {
    const stationId = currentStation?.id ?? null;

    if (!currentStation?.streamUrl) {
      stopFetch();
      clearBuffer();
      stationIdRef.current = null;
      return;
    }

    if (stationId !== stationIdRef.current) {
      console.log("[StreamBuffer] Nouvelle station détectée, démarrage du fetch direct.");
      stationIdRef.current = stationId;
      clearBuffer();
      startFetch(currentStation.streamUrl);
    }
  }, [currentStation?.id, currentStation?.streamUrl, startFetch, stopFetch, clearBuffer]);

  useEffect(() => {
    return () => {
      if (seekBlobUrlRef.current) URL.revokeObjectURL(seekBlobUrlRef.current);
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      stopFetch();
      recordingChunksRef.current = [];
    };
  }, [stopFetch]);

  const startRecording = useCallback(() => {
    if (!bufferAvailable || chunksRef.current.length === 0 || recordingDeadlineRef.current !== null) return;
    let startIdx = chunksRef.current.length - 1;
    if (!isLive && currentSeekOffsetSeconds > 0) {
      const now = Date.now();
      const targetTime = now - currentSeekOffsetSeconds * 1000;
      startIdx = 0;
      for (let i = 0; i < chunksRef.current.length; i++) {
        if (chunksRef.current[i].time >= targetTime) {
          startIdx = i;
          break;
        }
      }
    }
    const initialChunks = chunksRef.current.slice(startIdx).map(chunk => chunk.data);
    recordingChunksRef.current = initialChunks;
    recordingBytesRef.current = initialChunks.reduce((total, chunk) => total + chunk.byteLength, 0);
    recordingDeadlineRef.current = Date.now() + maxRecordingSeconds * 1000;
    setCompletedRecording(null);
    setIsRecording(true);
    setRecordingDuration(0);
    const startTime = Date.now();
    recordingTimerRef.current = setInterval(() => {
      setRecordingDuration(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);
    toast.success(t("player.recordingStarted"));
  }, [t, bufferAvailable, isLive, currentSeekOffsetSeconds, maxRecordingSeconds]);

  const stopRecording = useCallback(async (): Promise<{ blob: Blob; fileName: string } | null> => {
    if (recordingDeadlineRef.current === null) return null;
    setIsRecording(false);
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    const recordedChunks = recordingChunksRef.current;
    recordingChunksRef.current = [];
    recordingBytesRef.current = 0;
    recordingDeadlineRef.current = null;
    if (recordedChunks.length === 0) return null;

    const parts: BlobPart[] = recordedChunks as BlobPart[];
    const mime = detectedMimeRef.current;
    const blob = new Blob(parts, { type: mime });
    let ext = 'mp3';
    if (mime.includes('aac') || mime.includes('mp4')) ext = 'aac';
    else if (mime.includes('ogg')) ext = 'ogg';
    else if (mime.includes('flac')) ext = 'flac';

    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10);
    const timeStr = `${String(now.getHours()).padStart(2, '0')}h${String(now.getMinutes()).padStart(2, '0')}`;
    const stationName = (currentStation?.name ?? 'Station').replace(/[^a-zA-Z0-9À-ÿ\s-]/g, '').replace(/\s+/g, '_').slice(0, 40);
    const fileName = `RadioSphere_${stationName}_${dateStr}_${timeStr}.${ext}`;
    toast.success(t("player.recordingStopped"));
    setRecordingDuration(0);
    return { blob, fileName };
  }, [currentStation?.name, t]);

  finishRecordingRef.current = () => {
    stopRecording().then(result => { if (result) setCompletedRecording(result); });
    toast.info(t("player.recordingMaxReached"));
  };

  const returnToLiveInternal = useCallback(() => {
    if (seekBlobUrlRef.current) {
      URL.revokeObjectURL(seekBlobUrlRef.current);
      seekBlobUrlRef.current = null;
    }
    const streamUrl = currentStation?.streamUrl;
    if (streamUrl) {
      console.log("[StreamBuffer] Retour au direct via URL directe :", streamUrl);
      globalAudio.pause();
      globalAudio.src = streamUrl;
      globalAudio.load();
      globalAudio.play().catch(() => {});
    }
    setIsLive(true);
    setCurrentSeekOffsetSeconds(0);
  }, [currentStation?.streamUrl]);

  const seekBack = useCallback((seconds: number) => {
    if (seconds <= 0) {
      returnToLiveInternal();
      return;
    }
    const chunks = chunksRef.current;
    if (chunks.length < 2) return;
    const now = Date.now();
    const targetTime = now - seconds * 1000;
    let startIdx = 0;
    for (let i = 0; i < chunks.length; i++) {
      if (chunks[i].time >= targetTime) {
        startIdx = i;
        break;
      }
    }
    const selectedChunks = chunks.slice(startIdx);
    if (selectedChunks.length === 0) return;

    const parts: BlobPart[] = [];
    for (const c of selectedChunks) parts.push(new Uint8Array(c.data));
    const blob = new Blob(parts, { type: detectedMimeRef.current });
    if (seekBlobUrlRef.current) URL.revokeObjectURL(seekBlobUrlRef.current);
    const blobUrl = URL.createObjectURL(blob);
    seekBlobUrlRef.current = blobUrl;
    const actualOffset = (now - selectedChunks[0].time) / 1000;
    setCurrentSeekOffsetSeconds(Math.round(actualOffset));
    globalAudio.pause();
    globalAudio.src = blobUrl;
    globalAudio.load();
    globalAudio.play().catch(() => {});
    setIsLive(false);
  }, [returnToLiveInternal]);

  const returnToLive = useCallback(() => {
    if (isLive) return;
    returnToLiveInternal();
  }, [isLive, returnToLiveInternal]);

  const canSeekBack = bufferAvailable && bufferSeconds > 2;

  useEffect(() => {
    setRecordingAvailable(bufferAvailable);
  }, [bufferAvailable]);

  // Auto-stop recording when limit is reached
  useEffect(() => {
    if (!isRecording) return;
    if (recordingDuration >= maxRecordingSeconds) {
      // Auto-stop
      stopRecording().then(result => {
        if (result) setCompletedRecording(result);
      });
      if (!isPremium) {
        toast(t("player.standardRecordingLimit"), {
          description: t("player.upgradePremiumRecording"),
          action: { label: "Premium", onClick: () => {} },
        });
      } else {
        toast.info(t("player.recordingMaxReached"));
      }
    }
  }, [recordingDuration, maxRecordingSeconds, isRecording, isPremium, stopRecording, t]);

  useEffect(() => {
    const handleBlobEnded = () => {
      if (!isLive && seekBlobUrlRef.current && globalAudio.src.startsWith('blob:')) {
        returnToLiveInternal();
      }
    };
    const handleBlobError = () => {
      if (globalAudio.src && globalAudio.src.startsWith('blob:')) {
        returnToLiveInternal();
      }
    };
    globalAudio.addEventListener('ended', handleBlobEnded);
    globalAudio.addEventListener('error', handleBlobError);
    return () => {
      globalAudio.removeEventListener('ended', handleBlobEnded);
      globalAudio.removeEventListener('error', handleBlobError);
    };
  }, [isLive, returnToLiveInternal]);

  return (
    <StreamBufferContext.Provider value={{
      bufferSeconds, isRecording, recordingDuration, isLive, canSeekBack,
      bufferAvailable, recordingAvailable, currentSeekOffsetSeconds,
      maxSeekSeconds, maxRecordingSeconds,
      completedRecording, consumeRecording, startRecording, stopRecording, seekBack, returnToLive,
    }}>
      {children}
    </StreamBufferContext.Provider>
  );
}
