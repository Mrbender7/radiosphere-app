
- Dead-stream toasts go through `notifyStreamDead` in `PlayerContext` with the rule in `src/lib/deadStreamToast.ts` (Remove action only for favorites) — why: one place decides button and duration, covered by a test.
- The radio alarm is scheduled and played natively (`android-auto/Alarm*.java`: `setAlarmClock` + its own foreground service), never by a WebView timer — why: the WebView is suspended when the app is closed. Non-Android platforms use the in-app timer fallback in `AlarmContext`.
- Alarm timing lives in `src/lib/alarmSchedule.ts` (`nextAlarmTime`), mirrored by `AlarmReceiver.computeNext` in Java — why: both sides must agree on the next ring; change them together and keep the test.
- Never add `USE_EXACT_ALARM` or `USE_FULL_SCREEN_INTENT` to the manifest — why: Google Play reserves them for clock/calling apps; the alarm uses user-granted `SCHEDULE_EXACT_ALARM`.
- Native files are copied by the build script from `android-auto/`; a new native file needs its copy step, manifest entry and `registerPlugin` line in the current `.ps1` — why: the Android project is regenerated on every build.
- The song title is read natively (`IcyMetadataReader` in mirror mode, ExoPlayer metadata in Android Auto) and reaches the UI through the `nowPlaying` event into `NowPlayingContext` — why: the WebView audio element and `fetch` cannot read ICY titles.
- The title cleaning rule lives in `src/lib/songTitle.ts`, mirrored by `android-auto/SongTitleCleaner.java` — why: the app and the notification must show the same song; change them together and keep the test.
