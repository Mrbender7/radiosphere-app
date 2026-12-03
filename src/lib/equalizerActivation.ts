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
 * The settings the app opens with: the switch is always off, the saved bands are kept.
 * A saved "on" used to restart the equalizer on the first station and show an error nobody asked for.
 */
export function startupSettings<G>(stored: { enabled: boolean; gains: G }): { enabled: boolean; gains: G } {
  return { enabled: false, gains: stored.gains };
}

/**
 * What the equalizer does when a station starts or the switch moves.
 * Without a station it waits silently: switching it on with nothing playing is not an error.
 */
export function equalizerStep({ premium, enabled, hasStream, chainReady }: EqualizerSituation): EqualizerStep {
  if (!premium || !enabled) return "idle";
  if (chainReady) return "resume";
  return hasStream ? "activate" : "wait";
}
