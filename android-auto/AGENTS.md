# android-auto

- Who handles a transport command with a car: `shouldForwardToJs()` in `RadioBrowserService.java`, mirrored by `src/lib/carPlayback.ts`; native `onPlay` loads the station when nothing is loaded and never writes `STATE_PLAYING` itself — why: a connected car must never send commands to a silent page; change both together and keep the test.
