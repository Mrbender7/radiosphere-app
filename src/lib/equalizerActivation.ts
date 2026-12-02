export type EqualizerStep = "idle" | "wait" | "resume" | "activate";

export interface EqualizerSituation {
  premium: boolean;
  enabled: boolean;
  /** A station is actually playing on the audio element. */
  hasStream: boolean;
  /** The audio processing chain already exists. */
  chainReady: boolean;
}

/**
 * What the equalizer does when the app starts, a station starts or the switch moves.
 * Without a station it waits silently: a saved "on" must survive a launch with nothing playing.
 */
export function equalizerStep({ premium, enabled, hasStream, chainReady }: EqualizerSituation): EqualizerStep {
  if (!premium || !enabled) return "idle";
  if (chainReady) return "resume";
  return hasStream ? "activate" : "wait";
}
