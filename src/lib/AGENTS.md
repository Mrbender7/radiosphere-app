# src/lib

- Replay / podcast lookup for a station lives in `podcastDiscovery.ts` (name cleaning, `matchStrength` confidence, per-station cache; no age limit, showing nothing beats a stranger's podcast), used through `usePodcastMatch` and opened by `openPodcastSphere`; it runs only for the station on screen, never on TV — why: one tested place decides what counts as a match, and iTunes limits requests per device.
