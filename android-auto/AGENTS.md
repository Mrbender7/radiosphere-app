# android-auto

- Who handles a transport command with a car: `shouldForwardToJs()` in `RadioBrowserService.java`, mirrored by `src/lib/carPlayback.ts`; native `onPlay` loads the station when nothing is loaded and never writes `STATE_PLAYING` itself — why: a connected car must never send commands to a silent page; change both together and keep the test.
- Home-screen widgets only render native state and relay actions: playback updates come from `RadioBrowserService`, alarm changes go through `AlarmReceiver.arm()` / `cancelAll()`, and a cold tap uses a one-shot launch action — why: no stale WebView or second AlarmManager schedule may control playback or promise an alarm that Android did not arm.
