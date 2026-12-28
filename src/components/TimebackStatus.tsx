import { Circle, Radio, Rewind } from "lucide-react";

interface TimebackStatusProps {
  isPlaying: boolean;
  isLive: boolean;
  isRecording: boolean;
  bufferSeconds: number;
  seekSeconds: number;
  maxSeekSeconds: number;
  recordingSeconds: number;
  maxRecordingSeconds: number;
  isPremium: boolean;
  t: (key: string) => string;
}

const time = (seconds: number) => {
  const value = Math.max(0, Math.floor(seconds));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
};

export function TimebackStatus(props: TimebackStatusProps) {
  const { isPlaying, isLive, isRecording, bufferSeconds, seekSeconds,
    maxSeekSeconds, recordingSeconds, maxRecordingSeconds, isPremium, t } = props;
  const Icon = isRecording ? Circle : isLive ? Radio : Rewind;
  const title = isRecording ? t("timeback.recording") : !isPlaying ? t("timeback.paused")
    : isLive ? t("player.live") : t("timeback.rewound");
  return (
    <div className="timeback-status w-full max-w-sm rounded-2xl px-4 py-3" data-testid="timeback-status">
      <div className="flex items-center gap-2.5">
        <span className={`timeback-state-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${isRecording ? "is-recording" : isLive ? "is-live" : "is-rewound"}`}>
          <Icon className={`h-4 w-4 ${isRecording ? "fill-current rec-blink" : ""}`} aria-hidden="true" />
        </span>
        <p className="flex-1 min-w-0 text-sm font-semibold text-foreground">{title}</p>
        <span className="rounded-full border border-border bg-background/40 px-2 py-1 text-[10px] font-semibold text-muted-foreground">{isPremium ? "Premium" : "Standard"}</span>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span>{isRecording ? t("timeback.recorded") : bufferSeconds > 2 ? t("timeback.available") : t("timeback.preparing")}</span>
        {(isRecording || bufferSeconds > 2) && (
          <span dir="ltr" className="tabular-nums font-medium text-foreground/85">
            {isRecording ? `${time(recordingSeconds)} / ${time(maxRecordingSeconds)}`
              : `${time(bufferSeconds)} / ${time(maxSeekSeconds)}`}
          </span>
        )}
      </div>
      {!isLive && !isRecording && <p dir="auto" className="mt-1 text-xs text-muted-foreground">{t("timeback.behindLive")} <span dir="ltr" className="inline-block tabular-nums font-medium">−{time(seekSeconds)}</span></p>}
    </div>
  );
}