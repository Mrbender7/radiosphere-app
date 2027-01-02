# RadioSphere — Complete Technical Reference

> **Version**: 2.5.x | **Platform**: Web + Android (Capacitor) | **Last updated**: March 2026
>
> This document serves as a **knowledge base** for reproducing, debugging, or building a similar app. Each section includes a "Problems & Solutions" subsection documenting real issues encountered and how they were resolved.

---

## Table of Contents

1. [Overview & Architecture](#1-overview--architecture)
2. [Core Stack](#2-core-stack)
3. [Fonts & Design System](#3-fonts--design-system)
4. [Radio Data Source (radio-browser.info)](#4-radio-data-source)
5. [Audio Engine (Web)](#5-audio-engine-web)
6. [Internationalization (i18n)](#6-internationalization)
7. [Capacitor (Native Bridge)](#7-capacitor-native-bridge)
8. [Android Auto](#8-android-auto)
9. [Chromecast (Google Cast)](#9-chromecast-google-cast)
10. [Premium & Google Play Billing](#10-premium--google-play-billing)
11. [TimeBack Machine (Stream Buffer)](#11-timeback-machine-stream-buffer)
12. [Sleep Timer](#12-sleep-timer)
13. [Network Security](#13-network-security)
14. [Deployment](#14-deployment)
15. [Project Structure & Component Reference](#detailed-project-structure--component-reference)
16. [Troubleshooting & Known Native Issues](#15-troubleshooting--known-native-issues-the-gotchas)
17. [Sister App Bootstrap Guide](#17-sister-app-bootstrap-guide)

---

## 1. Overview & Architecture

RadioSphere is a radio streaming app with 30,000+ stations from [radio-browser.info](https://www.radio-browser.info/). It runs as a **web app** (SPA) wrapped in **Capacitor** for Android distribution, with native integrations for Android Auto, Chromecast, and Google Play Billing.

```
┌──────────────────────────────────────────────┐
│  React SPA (Vite + TypeScript)               │
│  ├── Pages: Home, Search, Library, Settings  │
│  ├── Contexts: Player, Favorites, Language,  │
│  │             StreamBuffer, SleepTimer,      │
│  │             Premium                        │
│  └── Services: RadioService (API client)     │
├──────────────────────────────────────────────┤
│  Capacitor Bridge                             │
│  ├── RadioAutoPlugin (Android Auto sync)     │
│  ├── CastPlugin (Chromecast)                 │
│  └── BillingPlugin (Google Play Billing)     │
├──────────────────────────────────────────────┤
│  Native Android Layer                         │
│  ├── RadioBrowserService (MediaBrowserService │
│  │   + ExoPlayer for Android Auto)           │
│  ├── CastPlugin.java (Cast SDK + MediaRouter)│
│  └── CastOptionsProvider.java                │
└──────────────────────────────────────────────┘
```

---

## 2. Core Stack

| Technology | Version | Role |
|---|---|---|
| **React** | 18.3 | UI framework |
| **Vite** | 5.4 | Build tool & dev server |
| **TypeScript** | 5.8 | Type safety |
| **Tailwind CSS** | 3.4 | Utility-first styling |
| **shadcn/ui** (Radix) | — | Component library (Dialog, Sheet, Tabs, etc.) |
| **React Router** | 6.30 | Client-side routing (single route: `/`) |
| **TanStack React Query** | 5.83 | Data fetching & caching for API calls |
| **Framer Motion** | 12.35 | Animations (page transitions, genre cards, player) |
| **Capacitor** | 8.0 | Native bridge (web → Android) |
| **Lucide React** | 0.462 | Icon library |
| **Sonner** + **Radix Toast** | — | Toast notifications (dual system) |

### How It Works

The app is a **single-page application** with one route (`/`). Navigation between Home, Search, Library, Settings, and Premium is handled by a **tab system inside `Index.tsx`**, not by React Router. This avoids route-based issues on Android where the WebView might try to navigate away.

The provider tree in `App.tsx`:
```
QueryClientProvider → TooltipProvider → LanguageProvider → FavoritesProvider
  → PlayerProvider → StreamBufferProvider → [Routes]
```

`PlayerProvider` receives an `onStationPlay` callback that adds the station to recents via `FavoritesContext`.

---

## 3. Fonts & Design System

### Fonts (loaded from Google Fonts)
- **Inter** (300–800): Body text, UI elements
- **Poppins** (600–700): Headings, display text
- **Noto Sans JP** (400–700): Japanese language support

### Design Tokens (CSS Variables in `index.css`)
Dark theme only (no light mode). All colors in HSL format:

```css
--background: 0 0% 4%;       /* Near-black */
--foreground: 0 0% 95%;      /* Near-white */
--primary: 225 90% 58%;      /* Blue accent */
--card: 0 0% 10%;            /* Card surfaces */
--muted-foreground: 0 0% 55%; /* Subdued text */
```

### Key CSS Tricks
- `body { overflow: hidden; position: fixed; }` — Prevents elastic scroll on mobile WebViews
- All scrollbars hidden globally (`::-webkit-scrollbar { display: none }`)
- Custom animations: `cassette-spin`, `rec-blink`, `live-pulse`, `shimmer`

---

## 4. Radio Data Source

**File**: `src/services/RadioService.ts`

### Mirror System

radio-browser.info has multiple mirrors. The service implements:

1. **Dynamic mirror discovery**: Fetches `https://all.api.radio-browser.info/json/servers` once per session
2. **Fallback mirrors**: 6 hardcoded mirrors as fallback (`de1`, `fr1`, `at1`, `nl1`, `fi1`, `all`)
3. **Mirror caching**: The first mirror that responds successfully is cached for the session
4. **Blacklisting**: Failed mirrors are blacklisted for 60 seconds, then retried
5. **Bounded attempts**: Max 6 mirror attempts per request

### Request Safety

```typescript
// Every request has a 5-second timeout via AbortController
const REQUEST_TIMEOUT_MS = 5000;

// JSON validation: detects when a mirror returns HTML instead of JSON
if (text.trim().startsWith("<!") || text.includes("<html")) {
  throw new Error("HTML response instead of JSON (Cloudflare/auth wall)");
}
```

### Problems & Solutions

| Problem | Cause | Solution |
|---|---|---|
| **API returns HTML instead of JSON** | Cloudflare protection / rate limiting on some mirrors | `fetchJsonArray()` checks content-type AND scans for `<html` in response body. Mirror gets blacklisted. |
| **Requests hang forever** | Mirror is up but unresponsive | 5-second `AbortController` timeout on every request |
| **Same broken mirror retried repeatedly** | No negative caching | Blacklist map with 60s TTL per mirror |
| **All mirrors fail** | Global outage or network issue | Blacklist cleared, all mirrors retried from scratch |

### Content Moderation (Content Firewall)

`src/services/contentFilter.ts` silently filters stations linked to violent extremism / terrorist organisations (Google Play policy compliance). Applied at four points: API layer (`RadioService`), playback guard (`PlayerContext`), local storage (`useFavorites`, weekly discoveries cache), and the Android Auto queue (`nativeMediaQueue`).

Matching rules, in order of strength:

| Rule | Field | Notes |
|---|---|---|
| Station UUID | `stationIds` | Exact Radio Browser UUID, zero false positives |
| Stream URL | `streamUrls` | Exact lowercase match |
| Domain | `domains` | Substring on homepage + stream URL |
| Name | `names` | Substring on the normalized name |
| **Name + country** | `nameByCountry` | Blocks a name **only** in a given ISO country (e.g. `Sam FM` / `Samaa FM` in `YE`), preserving innocuous homonyms elsewhere |
| Keywords | `keywords` | Substring on normalized name **or** any tag, multi-script (Arabic, Hebrew, Cyrillic, Greek, CJK, Hangul) |
| Regex | `regex` | Word-boundary patterns (`\bhts\b`, `\bhouthi(s)?\b`, …) |

All comparisons use `normalizeText()` (NFKD, diacritics/tashkeel/tatweel stripped, Arabic and Hebrew letter unification, letters+digits only). Blocking is always silent — no toast, no station identity in logs. An optional remote blocklist (`REMOTE_BLOCKLIST_URL`, 24 h localStorage cache) can extend every field OTA.

#### Periodic audit workflow

`scripts/scan-radiobrowser.py` scans a full Radio Browser dump (`stations.json`) and reports candidate stations by whole-word keyword match and by sensitive country. Its output is reviewed **manually**, then confirmed hits are added to `stationIds` (exact UUIDs) and, when the name itself is unambiguous, to `keywords`.

Known false positives — never block these:

| Station | UUID | Why it matched |
|---|---|---|
| SAM FM Hampshire (GB) | `484f4416-…`, `93f0757d-…` | Innocuous music station sharing the "Sam FM" name |
| Tamil_Murasam FM (IN) | `094d3902-…` | Substring "…sam fm" inside "Murasam FM" |

Being broadcast from a sensitive country is a **review signal, not a blocking criterion**: Yemeni Quranic and local stations are only blocked when individually confirmed, never as a whole-country ban.

---



## 5. Audio Engine (Web)

**File**: `src/contexts/PlayerContext.tsx`

### Global Audio Element

```typescript
// Created ONCE at module level — survives React re-renders and unmounts
export const globalAudio = new Audio();
globalAudio.playsInline = true;
globalAudio.preload = "auto";
```

This is **critical**. If the Audio element is created inside a component, React re-renders will destroy and recreate it, causing audio interruptions.

### Background Playback (Android WebView)

Android WebView aggressively kills background processes. Three mechanisms keep audio alive:

#### 1. Silent Audio Loop
```typescript
const SILENCE_DATA_URI = "data:audio/wav;base64,UklGRigA...";
const silentAudio = new Audio();
silentAudio.loop = true;
silentAudio.volume = 0.01;
silentAudio.src = SILENCE_DATA_URI;
```
A second `Audio` element plays a silent 1-second WAV on loop. This tricks the WebView into thinking audio is actively playing, preventing process termination. Started when playback begins, stopped on pause.

#### 2. WakeLock API
```typescript
wakeLockRef.current = await navigator.wakeLock.request('screen');
```
Prevents the screen from sleeping during playback. Released on pause.

#### 3. Visibility Change Recovery
```typescript
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && isPlayingRef.current) {
    setTimeout(() => {
      audio.play().catch(() => {});
      startSilentLoop();
    }, 500);
  }
});
```
When the app returns to foreground, forces audio resume after 500ms delay (WebView needs time to restore).

### Stream Recovery

- **Heartbeat watchdog** (every 10s): Checks if audio element is in a dead state (paused but should be playing, `networkState === 3`, low `readyState`). Triggers `reloadStream()`.
- **Stalled/Ended handlers**: Wait 2 seconds, then auto-reload if stream is still dead. Prevents false positives from brief network hiccups.
- **Max 3 retries**: Counter resets on successful canplay. Prevents infinite reload loops.
- **15-second timeout** on stream load: If canplay doesn't fire within 15s, gives up.

### MediaSession API (Lock Screen Controls)

```typescript
navigator.mediaSession.metadata = new MediaMetadata({
  title: station.name,
  artist: "Radio Sphere",
  artwork: [{ src: artworkUrl, sizes: '512x512', type: 'image/png' }],
});
navigator.mediaSession.setActionHandler('play', handlePlay);
navigator.mediaSession.setActionHandler('pause', handlePause);
```

Artwork URLs are forced to HTTPS for display purposes (MediaSession requires HTTPS for images).

### Cast-Aware Playback

When Chromecast is active (`isCasting === true`), the `play()` function:
1. Pauses local audio completely
2. Stops the silent loop and heartbeat
3. Sends media to Cast device via `castLoadMedia(station)`
4. Updates MediaSession metadata (lock screen still shows info)
5. **Returns early** — no local streaming

### Problems & Solutions

| Problem | Cause | Solution |
|---|---|---|
| **Audio dies in background on Android** | WebView kills process when tab is backgrounded | Silent audio loop + WakeLock + visibilitychange handler |
| **Stream stops after ~30 minutes** | Server drops connection, stalled event fires | Heartbeat watchdog (10s) + stalled handler with 2s debounce |
| **Infinite reload loops** | Stream permanently dead | Max 3 retries, then stops |
| **Pause/resume race condition** | Stalled handler fires during intentional pause | `pausedAtRef` timestamp check: ignore stalled events within 3s of pause |
| **Blob URL errors in heartbeat** | TimeBack Machine swaps audio src to blob:// | Heartbeat skips reload when `audio.src.startsWith('blob:')` |

---

## 6. Internationalization

**Files**: `src/contexts/LanguageContext.tsx`, `src/i18n/translations.ts`

### Design
Custom lightweight i18n — no external library (no i18next, no react-intl). Just a TypeScript object:

```typescript
const translations: Record<Language, Record<string, string>> = {
  en: { "home.title": "Home", ... },
  fr: { "home.title": "Accueil", ... },
  es: { ... }, de: { ... }, ja: { ... }, nl: { ... },
  "zh-CN": { ... }, "zh-TW": { ... }, ar: { ... }, hi: { ... },
  ru: { ... }, "pt-BR": { ... }, uk: { ... }, sv: { ... }, tr: { ... }, pl: { ... }
};
```

### Supported Languages (16)

| Code | Language | Native Name |
|---|---|---|
| `en` | English | English |
| `fr` | French | Français |
| `es` | Spanish | Español |
| `de` | German | Deutsch |
| `ja` | Japanese | 日本語 |
| `nl` | Dutch | Nederlands |
| `zh-CN` | Chinese (Simplified) | 简体中文 |
| `zh-TW` | Chinese (Traditional) | 繁體中文 |
| `ar` | Arabic | العربية |
| `hi` | Hindi | हिन्दी |
| `ru` | Russian | Русский |
| `pt-BR` | Portuguese (Brazil) | Português (Brasil) |
| `uk` | Ukrainian | Українська |
| `sv` | Swedish | Svenska |
| `tr` | Turkish | Türkçe |
| `pl` | Polish | Polski |

### Language Detection (priority order)
1. `localStorage.getItem("radiosphere_language")` (user's previous choice)
2. `navigator.language` prefix matching (`fr-FR` → `fr`)
3. Default: `en`

### Usage
```tsx
const { t } = useTranslation();
return <h1>{t("home.title")}</h1>;
```

Fallback: if key not found, returns the key itself.

---

## 7. Capacitor (Native Bridge)

### How It Works

Capacitor wraps the React SPA in an Android WebView. Custom plugins bridge JavaScript ↔ Java:

```
TypeScript (registerPlugin)  ←→  Java (@CapacitorPlugin)
```

### Custom Plugins

| Plugin | File (TS) | File (Java) | Purpose |
|---|---|---|---|
| `RadioAutoPlugin` | `src/plugins/RadioAutoPlugin.ts` | `android-auto/RadioAutoPlugin.java` | Sync favorites/recents to SharedPreferences for Android Auto; `nowPlaying` event and `setNowPlayingEnabled` for the song title |
| `CastPlugin` | `src/hooks/useCast.ts` (inline) | `android-auto/CastPlugin.java` | Chromecast discovery, session management, media loading |
| `BillingPlugin` | `src/plugins/BillingPlugin.ts` | (separate) | Google Play Billing for premium purchase |
| `AlarmPlugin` | `src/plugins/AlarmPlugin.ts` | `android-auto/AlarmPlugin.java` (+ `AlarmReceiver`, `AlarmService`, `AlarmBootReceiver`) | Premium radio alarm: exact scheduling and native playback with the app closed |

### Plugin Registration Pattern

```typescript
// TypeScript side
const BillingPlugin = registerPlugin<BillingPluginInterface>("BillingPlugin");

// Java side — register in MainActivity.kt
registerPlugin(CastPlugin.class);
registerPlugin(RadioAutoPlugin.class);
```

### Platform Detection

```typescript
function isCapacitorAndroid(): boolean {
  return !!(window as any).Capacitor?.isNativePlatform?.() &&
         (window as any).Capacitor?.getPlatform?.() === 'android';
}
```

All native calls are guarded: if not on Android, they silently return (no crashes in browser).

### Google TV / Android TV (v1.7.0)

The same AAB targets phones and televisions.

- **Single switch**: `src/lib/tvMode.ts` asks `RadioAutoPlugin.getDeviceInfo()` once (`UiModeManager` television type or leanback feature), stores the answer and sets the `tv` class on `<html>` before the first render (`src/main.tsx`). `useTvMode()`, `isTv()`, the Tailwind `tv:` variant and `html.tv` rules in `index.css` are the only entry points. `?tv=1` simulates a TV in the browser preview only.
- **v1.7.6**: the equalizer always opens switched off (`startupSettings` in `src/lib/equalizerActivation.ts`), saved bands kept, so no equalizer error can appear at launch on phone or TV; `ACCESS_FINE_LOCATION` removed (see Chromecast native permissions).
- **v1.7.5 text entry (TV only)**: every text field is kept `readOnly` (marked `data-tv-locked`) while the remote only passes over it, so the keyboard never opens on focus. OK (page key event, or Android's `tvOk` relay) unlocks the field, re-selects it and the WebView's own keyboard opens, also requested natively (`RadioAutoPlugin.showKeyboard`, two attempts); the keyboard's Enter or leaving the field locks it again. Rule: `okAction` in `src/lib/tvTextEntry.ts`. The Android entry window of 1.7.3 (`promptText`) and `inputmode="none"` are gone: they showed no keyboard at all. `?tv=1` in the preview behaves the same with a physical keyboard.
- **v1.7.2 remote control (TV only)**: list rows (`data-tv-row`) expose their heart and menu with left/right (`pickRowControl`, `rowExit`); right past the end of a line jumps to the mini player and up/left returns to the origin; home genre cards are focusable (`role="button"`, `tabIndex`).
- **v1.7.1 refinements (TV only)**: text fields stay closed (`inputmode="none"`) until OK is pressed; the mini player has no inner buttons and only opens the full-screen player; `pickNeighborInAreaFirst` walks the scrolling page before any pinned bar; focusable elements get a `scroll-margin` so the focus frame is never clipped; the screen wake lock is not requested (`shouldKeepScreenOn`) so the TV screensaver can start during playback.
- **Remote navigation**: `src/hooks/useTvNavigation.ts` (active only in TV mode) moves focus with the pure geometric rule in `src/lib/tvFocus.ts`, scopes it to the top-most open layer (`role="dialog"`, `fixed inset-0`), restores focus when a layer closes, lets sliders, text fields and open drop-down lists keep their own arrows, and shows the address of external links instead of opening a browser. `closeTopTvLayer()` handles the Back key (`data-tv-close` button or Escape for Radix dialogs) before the usual back order; on the home screen one Back press opens the exit dialog.
- **Layout**: `TvSideNav` replaces `BottomNav`; the full-screen player becomes a two-column grid (`data-tv-player-*` hooks); the TimeBack Machine is compacted to fit 540 CSS px (a 1080p TV WebView reports about 960x540).
- **Hidden on TV** (`tv:hidden`): Chromecast, radio alarm, favorites import/export, share/rate, other apps, social links, Android Auto options, recording, volume slider, copy / YouTube / Spotify history actions. Cast is not initialised and no permission is requested at onboarding.
- **Manifest** (injected by the `.ps1`): `LEANBACK_LAUNCHER` intent filter, `android:banner="@drawable/tv_banner"`, and `uses-feature` leanback / touchscreen / location / gps / network location / wifi / bluetooth / microphone all `required="false"`. No new permission.
- **Not covered yet**: home-screen recommendation rows, global voice search, alarm on TV, favorites sync between phone and TV.

---

## 8. Android Auto

> **Since v1.7.8**: once a car is connected, play / pause / next / previous are handled natively (`shouldForwardToJs()` in `RadioBrowserService.java`, mirrored and tested by `src/lib/carPlayback.ts`). `onPlay` loads the last station when nothing is loaded (MA-1 kept: nothing starts unrequested), `PLAYING` is only published by the player listener, the skip queue falls back to recents, the phone's last played station is saved for the car, and a station picked on the phone while the car is connected plays through the car (`playTarget`, `getCarState`). Diagnostics: `adb logcat -s RadioSphereAA`.

**File**: `android-auto/RadioBrowserService.java` (~1100 lines)

### Architecture

```
WebView (Capacitor)  ──syncFavorites()──>  SharedPreferences
                     ──syncRecents()──>        │
                     ──notifyPlaybackState()──> │
                                               ▼
                                    RadioBrowserService
                                      (MediaBrowserServiceCompat)
                                        ├── Browse Tree
                                        │   ├── "Top Stations" (API)
                                        │   ├── "Mes Favoris" (SharedPreferences)
                                        │   └── "Récents" (SharedPreferences)
                                        ├── Voice Search (API)
                                        └── ExoPlayer (native audio)
```

### Key Design Decisions

1. **ExoPlayer for audio** (not WebView): Android Auto requires a `MediaBrowserServiceCompat` which runs independently of the WebView. ExoPlayer provides stable background audio in car environments.

2. **SharedPreferences for data sync**: The WebView writes favorites/recents as JSON strings to SharedPreferences via `RadioAutoPlugin`. The native service reads them. This is fast and doesn't require a database.

3. **Live sync via static methods**: `RadioBrowserService.updateFavorites()` is a static method called by `RadioAutoPlugin.syncFavorites()`. It triggers `notifyChildrenChanged()` to refresh the browse tree in real-time on the car screen.

4. **Dual-mode service**: `RadioBrowserService` handles BOTH Android Auto playback AND lock-screen notification (mirror mode from WebView). The `onStartCommand()` method handles `ACTION_UPDATE` intents for mirror mode.

### Stream URL Resolution

Radio streams often require resolution before playback:

```java
// 1. Follow up to 5 HTTP redirects (manual, not automatic)
String resolved = followRedirects(urlStr, 5);

// 2. HEAD request for Content-Type detection
HttpURLConnection headConn = (HttpURLConnection) new URL(resolved).openConnection();
headConn.setRequestMethod("HEAD");
String serverContentType = headConn.getContentType();

// 3. Parse .m3u / .pls playlists to extract actual stream URL
if (isM3u) return parseM3uPlaylist(resolved);
if (isPls) return parsePlsPlaylist(resolved);

// 4. Async with 8-second timeout, fallback to raw URL
Future<String> future = executor.submit(() -> resolveStreamUrl(url));
return future.get(8000, TimeUnit.MILLISECONDS);
```

### Protocol Fallback (HTTP ↔ HTTPS)

If a stream buffers for more than 8 seconds:

```java
private void tryProtocolFallback() {
    String url = currentStation.streamUrl;
    if (url.startsWith("https://")) {
        url = url.replace("https://", "http://");
    } else {
        url = url.replace("http://", "https://");
    }
    triedProtocolFallback = true;
    // Try playing with swapped protocol
}
```

### Problems & Solutions

| Problem | Cause | Solution |
|---|---|---|
| **Android Auto doesn't show the app** | Must enable "Unknown Sources" in Android Auto developer settings for sideloaded apps | Enable developer mode: tap Android Auto settings version 10 times, then enable "Unknown Sources" |
| **French accents display as □ on car screens** | Java string compilation issue with non-ASCII characters | Use Unicode escapes: `"Mes Favoris"` → `"Mes Favoris"` with `\u00e9` etc. in browse tree labels |
| **Station artwork shows broken image icon** | Android Auto crashes with null/empty image URIs | Use `FLAG_BROWSABLE` without icons for empty states; always provide fallback bitmap from `R.drawable.station_placeholder` |
| **Audio cuts when switching between Android Auto and phone** | AudioFocus not properly handled | Full `AudioFocusRequest` implementation with ducking (volume 0.2 during transient loss) and resume on focus gain |
| **Buffering hangs forever** | Stream URL is a playlist (.m3u/.pls), not a direct audio stream | `resolveStreamUrl()` with HEAD request + playlist parsing before passing to ExoPlayer |
| **Service killed by Android in background** | Missing foreground service type | `FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK` on Android 14+ (`Build.VERSION.SDK_INT >= 34`) |

---

## 9. Chromecast (Google Cast)

**Files**: `src/hooks/useCast.ts`, `android-auto/CastPlugin.java`, `android-auto/CastOptionsProvider.java`

### Dual-Path Architecture

| Context | SDK Used | Why |
|---|---|---|
| **Web (browser)** | Google Cast Web SDK (`cast_sender.js`) | Standard web integration |
| **Native (Capacitor)** | Android Cast SDK (`play-services-cast-framework`) via `CastPlugin.java` | WebView doesn't support Cast SDK natively |

The `useCast()` hook detects the platform and uses the appropriate path:

```typescript
const isNative = isCapacitorNative();
if (isNative) {
  // Use CastPlugin (Capacitor plugin → Java)
} else {
  // Use window.cast.framework (Web SDK)
}
```

### Cast SDK Loading (Web)

In `index.html`, a **bridge script** runs before React mounts:

```html
<script>
  window.__castSdkReady = false;
  window['__onGCastApiAvailable'] = function(isAvailable) {
    window.__castSdkReady = true;
    window.dispatchEvent(new Event('castSdkReady'));
  };
</script>
<script src="https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1" async></script>
```

This prevents a race condition: if React mounts before the Cast SDK loads, `__onGCastApiAvailable` would be overwritten. The bridge captures early availability and re-emits it as a DOM event.

### App IDs

- **Test**: `CC1AD845` (Google Default Media Receiver — works with any stream, good for validating discovery)
- **Production**: `65257ADB` (Custom RadioSphere receiver at `public/cast-receiver.html`)

**Critical**: `CastPlugin.java` and `CastOptionsProvider.java` must use the **same** App ID.

### Native Permissions (Android 13+)

> **Since v1.7.6**: `ACCESS_FINE_LOCATION` is no longer declared (Google Play Minimum Scope Location policy, enforced 27 Jan 2027) and is stripped from the merged manifest with `tools:node="remove"`. Cast discovery uses `NEARBY_WIFI_DEVICES` alone on Android 13+ and `ACCESS_COARSE_LOCATION` (`maxSdkVersion="32"`) on Android 12 and below. The older notes below that mention `ACCESS_FINE_LOCATION` are history; if discovery fails on Android 13+, do not re-add it without filing the Play Console location declaration.

```java
// Android 13+ requires NEARBY_WIFI_DEVICES for mDNS/Cast discovery
if (Build.VERSION.SDK_INT >= 33) {
    // Check: NEARBY_WIFI_DEVICES + ACCESS_FINE_LOCATION
    // Request at runtime before Cast initialization
}
// Android ≤12: ACCESS_FINE_LOCATION or ACCESS_COARSE_LOCATION
```

The `CastPlugin` handles permission requests automatically. If denied, Cast remains visible but no devices are discoverable.

### Stream URL Resolution on Cast

v2.5.4 added stream resolution on the native side before sending to Chromecast:

```java
// Background thread with 8s timeout
String resolvedUrl = resolveStreamUrlSafely(streamUrl);
String contentType = detectMimeType(resolvedUrl);

// No HTTPS forcing (was breaking HTTP-only streams)
MediaInfo mediaInfo = new MediaInfo.Builder(resolvedUrl)
    .setStreamType(MediaInfo.STREAM_TYPE_LIVE)
    .setContentType(contentType)  // "audio/mpeg", "audio/aac", etc.
    .build();
```

### Problems & Solutions

| Problem | Cause | Solution |
|---|---|---|
| **No Chromecast devices found on Android 13+** | Missing `NEARBY_WIFI_DEVICES` permission | Added runtime permission request in `CastPlugin.initialize()`, plus `NEARBY_WIFI_DEVICES` in AndroidManifest with `neverForLocation` flag |
| **Cast SDK not loaded when React mounts** | Async script loading race condition | Bridge script in `index.html` captures `__onGCastApiAvailable` early, re-emits as `castSdkReady` DOM event. `useCast()` also checks `window.__castSdkReady` flag. Safety timeout at 10s. |
| **Audio plays on both phone and Chromecast** | Local audio not suspended during casting | `play()` function checks `isCasting` flag, pauses local audio, stops silent loop & heartbeat before sending to Cast |
| **Chromecast can't play HTTP streams** | v2.5.3 forced HTTPS on all stream URLs | v2.5.4: Removed `.replace('http://', 'https://')` everywhere — stream URLs sent as-is. Only logo images are forced HTTPS. |
| **Chromecast fails on .m3u/.pls URLs** | Cast receiver can't parse playlist formats | `resolveStreamUrl()` fetches and parses playlists on native side before sending the resolved direct URL to Cast |
| **MIME type `audio/*` rejected by some receivers** | Generic content type | `detectMimeType()` inspects URL extension: `.aac` → `audio/aac`, `.ogg` → `audio/ogg`, default `audio/mpeg` |

---

## 10. Premium & Google Play Billing

**Files**: `src/contexts/PremiumContext.tsx`, `src/plugins/BillingPlugin.ts`

### Architecture

```typescript
// Native: Google Play Billing Library v6.1.0
BillingPlugin.queryPurchases()    // Check existing purchases on mount
BillingPlugin.purchasePremium()   // Launch purchase flow (product: "rs_premium_lifetime")
BillingPlugin.restorePurchases()  // Explicit restore action

// Web: Debug mode with password
unlockWithPassword("TESTPREMIUM007") // For testing only
```

### State Management

```typescript
const [isPremium, setIsPremium] = useState(() => {
  if (isNative) return false;  // Wait for queryPurchases()
  // Web: check localStorage cache
  return localStorage.getItem("radiosphere_premium") === PREMIUM_HASH;
});
```

On native, the real purchase status is determined by `BillingPlugin.queryPurchases()` on mount. If billing is unavailable (airplane mode, etc.), falls back to localStorage cache.

### Premium Features
- **Radio Alarm**: wakes the user with a chosen station, even with the app closed (details below)
- **Song history**: the last 200 songs heard, with copy / YouTube / Spotify / play the station (the live song title itself is free; details below)
- **Sleep Timer**: Configurable countdown (15/30/45/60/90/120 min), auto-pause
- **TimeBack Machine**: 5-minute stream buffer + recording (up to 10 min)

---


### Radio Alarm (Premium)

**Files**: `src/lib/alarmSchedule.ts` (pure rule + tests), `src/contexts/AlarmContext.tsx`, `src/components/AlarmCard.tsx`, `src/components/AlarmRingingBanner.tsx`, `src/plugins/AlarmPlugin.ts`, `android-auto/Alarm*.java`.

The web audio engine lives in the WebView, which is suspended when the app is closed, so the alarm is scheduled and played by Android itself:

```text
AlarmCard -> AlarmContext -> AlarmPlugin.schedule() -> AlarmManager.setAlarmClock()
   (alarm time) -> AlarmReceiver -> AlarmService (foreground, mediaPlayback)
        ExoPlayer on the ALARM stream, fade-in from 5 %
        no sound after 20 s or error -> phone alarm ringtone
        notification: Stop / Snooze     auto-stop after 60 min
```

- **One alarm**: time, repeat days (none = one-shot), station, fade-in (off / 1 / 3 min), snooze (5 / 9 min).
- **Settings and translated notification labels** are written to SharedPreferences `RadioAlarmPrefs` at scheduling time; the receiver re-arms the next occurrence itself. `AlarmBootReceiver` re-arms after reboot, app update, time or time-zone change.
- **Permissions**: `SCHEDULE_EXACT_ALARM` (user-granted "Alarms & reminders", no Play Console declaration) and `RECEIVE_BOOT_COMPLETED`. `USE_EXACT_ALARM` and `USE_FULL_SCREEN_INTENT` are deliberately not used (reserved by Google Play for clock/calling apps).
- **Premium guard**: `enable()` refuses without Premium; losing Premium cancels the native alarm.
- **Content filter**: the chosen station goes through `isStationSafe` before scheduling.
- **Windows / Linux / web**: no native alarm; a timer in `AlarmContext` rings through the normal player while the app stays open (stated in the card).
- **Announcement**: `PremiumNewsModal` (storage key `radiosphere_premium_news_alarm_widget_seen`) shows the home-screen widget first, with a button that opens Settings on the alarm card (`OPEN_ALARM_SETTINGS_EVENT`).

### Simplified station artwork (v1.8.3, round transparent sphere since v1.8.5)

**Files**: `src/lib/stationArtwork.ts`, `src/assets/station-placeholder.webp.asset.json`, `android-auto/res/drawable/station_placeholder.jpg`, `public/cast-receiver.html`, plus the current `.ps1`.

- One 1200 × 1200 WebP with a transparent surround (about 94 KB) is shared by station cards, both players, song history, the TimeBack cassette and preload. Real station logos still take priority; the fallback covers missing logos and image errors.
- A real optimized 800 × 800 JPEG (about 62 KB), composited on the app's dark background because JPEG carries no alpha, keeps the existing native resource name, so Android Auto, Android notifications, the lock screen and the playback widget all use the same sphere.
- `stationPlaceholderPublicUrl` supplies an absolute HTTPS URL to Web/native Cast and desktop MediaSession notifications. The Android media bundler stores this public URL as `publicUrl` before rewriting the in-app pointer to `/player-animation/station-placeholder.webp`.
- The Cast receiver falls back on missing or broken artwork and disables its error handler if the fallback itself fails. The production receiver at `radiosphere.be` is hosted by RadioSphere SITE and must be deployed there separately.

### Android home-screen widgets (v1.8.2)

**Files**: `android-auto/RadioWidgetProvider.java`, `android-auto/AlarmWidgetProvider.java`, `RadioBrowserService.java`, `AlarmReceiver.java`, `AlarmPlugin.java`, `src/lib/widgetLaunch.ts`, `src/lib/alarmNativeSync.ts`, `src/hooks/useAndroidWidgetLaunch.ts`, plus the layouts and metadata generated by the current `.ps1`.

- **Playback**: the service refreshes station name, Play/Pause state and artwork at the same points as the unified notification. `onUpdate()` renders the saved state after a launcher redraw or reboot and reloads the persisted station artwork off the UI thread. The background opens the app. The button uses a direct activity `PendingIntent` (no broadcast-to-activity trampoline) with a one-shot `toggle_playback` action. `RadioAutoPlugin` sends the same full station payload from both cold consumption and warm intents; warm events are retained until a listener exists. The bridge saves `last_station_json` immediately, with a fallback to the older playback snapshot. `useAndroidWidgetLaunch` subscribes before consuming and keeps its subscription across player rerenders; `runWidgetLaunch()` loads the persisted station after onboarding, or toggles the already loaded matching station. No scheduled restart or new permission is added. Android behaviour still requires device validation.
- **Alarm (Premium)**: shows time, repeat days (or one-shot), station and an On/Off button. It reads `RadioAlarmPrefs` and calls only `AlarmReceiver.arm()` / `cancelAll()`, never a second AlarmManager schedule. No station or missing exact-alarm permission opens the existing alarm card without showing a false enabled state. `AlarmPlugin.syncWidget()` mirrors the app language and real Premium state; losing Premium cancels the alarm. `AlarmContext` reads native state on launch, visibility and ringing events so widget changes appear in Settings. One-shot completion, re-arming, cancellation, reboot and clock changes refresh the widget.
- **Packaging**: both providers are copied from `android-auto/`; the script generates `widget_layout.xml`, `widget_alarm_layout.xml`, both `appwidget-provider` resources and both manifest receivers. No new permission and no TV/Windows/Linux widget.

### Song Title & Song History

**Free**: the song being played, shown under the station name. **Premium**: the history of songs heard.

**Files**: `src/lib/songTitle.ts` (cleaning rule + tests), `src/lib/songHistory.ts` (history rule + tests), `src/contexts/NowPlayingContext.tsx`, `src/components/SongHistorySheet.tsx`, `android-auto/IcyMetadataReader.java`, `android-auto/SongTitleCleaner.java`, plus additions in `RadioBrowserService.java` / `RadioAutoPlugin.java`.

The WebView `<audio>` element cannot see the titles a station sends (ICY metadata) and `fetch` is blocked by CORS, so the title is read natively:

```text
WebView plays (mirror mode):
  RadioBrowserService -> IcyMetadataReader: short side connection with "Icy-MetaData: 1",
  reads the first metadata block, closes, retries every ~20 s while playing
Android Auto (ExoPlayer plays): Player.Listener.onMediaMetadataChanged, no extra connection

raw title -> SongTitleCleaner (Java) -> MediaSession title = song, artist = station -> notification / lock screen / Auto
          -> "nowPlaying" event -> NowPlayingContext -> cleanSongTitle (TS) -> MiniPlayer, FullScreenPlayer, history
```

- **Cleaning rule**: drops empty text, the station name repeated, jingles / ads, web addresses; splits "Artist - Title". `SongTitleCleaner.java` mirrors `src/lib/songTitle.ts`; change both together.
- **Display**: the station name stays the large line; the song takes the small line (replaces the genres in the mini player, one extra line in the full-screen player). No title known = unchanged screens.
- **Hidden** while paused for more than 30 s, while listening in the past (TimeBack Machine) and when the user switches off "Show the current song" (`radiosphere_show_song_title`); the app tells the service through `setNowPlayingEnabled`.
- **Stops by itself** for stations without `icy-metaint`, HLS streams and playlists, and after 3 failed reads. Old Shoutcast servers answering `ICY 200 OK` are read over a plain socket.
- **History**: `localStorage` key `radiosphere_song_history`, newest first, 200 entries, same song in a row on the same station stored once. Recorded for everyone, viewable with Premium (history button in the full-screen player, entry in Settings).
- **Not covered**: Chromecast receiver screen, Windows / Linux (no native reader), album artwork.
- **Preview only**: `window.dispatchEvent(new CustomEvent("radiosphere:debug-now-playing", { detail: { raw: "Artist - Title" } }))` simulates a title in development builds.

### Podcast Sphere bridge (v1.7.9)

- `src/lib/podcastDiscovery.ts`: pure rules (`cleanStationName`, `isSearchable`, `matchStrength`/`isRelevant` — publisher is the radio, or its full multi-word name appears, or the feed sits on the radio's own site; a one-word name is never trusted through a title —, `isAlive` as a tie-break only, no age limit, `pickMatch`, `searchNames` two searches at most) + iTunes Search by JSONP (`media=podcast`, station country store) + 7-day per-station cache in `localStorage` (`radiosphere_podcast_cache_v2`, "nothing found" cached too, network failures not cached).
- `usePodcastMatch(station, active)` searches only while the favourite card or the full player is open; never on TV.
- UI: `PodcastSphereCard` in `FavoriteEditModal`, `PodcastSphereButton` in the `FullScreenPlayer` header. Free for everyone.
- Opening: `RadioAutoPlugin.openPodcastSphere` sends `ACTION_VIEW podcastsphere://podcast?id=<collectionId>&feed=<feedUrl>` restricted to `com.fhm.podcastsphere`; if no activity answers, Google Play opens. Other platforms open the Play page. Podcast Sphere must declare the `podcastsphere` scheme for the direct opening.
- Dialog scroll lock: `html body[data-scroll-locked] { position: fixed !important }` keeps the app's fixed body while a Radix dialog is open; without it every list behind a dialog jumps to the top.

## 11. TimeBack Machine (Stream Buffer)

### Visual refresh — v1.8.4 (47)

The cassette uses `src/assets/timeback-cassette-shell.webp.asset.json` (optimized 249 KB WebP), with live station label, logo and animated reels in `CassetteAnimation`. `TimebackStatus` replaces the debug panel with localized playback/recording status and actual Standard/Premium durations. Audio and transport logic are unchanged. the current `.ps1` bundles the cassette locally for Capacitor before the web build. Preview layouts and states were verified; native device validation still requires the Android build.

### Reel rotation & overlay stability — v1.8.5 (48)

`CassetteAnimation` spins both reels smoothly whenever `isPlaying` is true (live, rewound and slightly faster while recording) with stable CSS durations and `animation-play-state: paused` on pause, while isolating `drop-shadow` on the static shell image. `FullScreenPlayer` hides its player layer and suspends `ShibaPlayerAnimation` while `TimebackMachine` is open to eliminate Android WebView compositing flashes. `radiosphere_v1_8_5.ps1` packages v1.8.5 (48).

**File**: `src/contexts/StreamBufferContext.tsx`

### How It Works

The TimeBack Machine captures raw audio data from the stream in parallel with normal playback:

```
Station Stream URL
    │
    ├──→ globalAudio (normal playback via <audio> element)
    │
    └──→ fetch() with ReadableStream (parallel capture)
            │
            └──→ TimestampedChunk[] (circular buffer)
                    ├── data: Uint8Array (raw bytes)
                    ├── time: Date.now() (capture timestamp)
                    └── byteOffset: cumulative byte position
```

### Buffer Management

```typescript
const MAX_BUFFER_DURATION = 5 * 60;          // 5 minutes
const MAX_BUFFER_BYTES = 5 * 60 * 20 * 1024; // ~6 MB (assumes ~20 KB/s)
const MAX_RECORDING_DURATION = 10 * 60;       // 10 minutes max recording
```

Oldest chunks are trimmed when buffer exceeds `MAX_BUFFER_BYTES`.

### Seek Back

When the user seeks back N seconds:
1. Find the chunk whose timestamp is closest to `now - N seconds`
2. Concatenate all chunks from that point to now into a `Blob`
3. Create a `blob://` URL via `URL.createObjectURL()`
4. Swap `globalAudio.src` to the blob URL
5. Set `isLive = false`

### Return to Live

When seek-back blob finishes playing (or user clicks "Live"):
1. Revoke the blob URL
2. Set `globalAudio.src` back to the station's stream URL
3. Set `isLive = true`

### Recording

Recording marks a start index in the chunk buffer. When stopped:
1. Slice all chunks from start index to current
2. Create a Blob with detected MIME type
3. Generate filename: `RadioSphere_{StationName}_{date}_{time}.{ext}`
4. Return `{ blob, fileName }` for download

### MIME Detection

```typescript
const contentType = response.headers.get('Content-Type') || 'audio/mpeg';
detectedMimeRef.current = contentType.split(';')[0].trim();
// Used for Blob type and file extension (.mp3, .aac, .ogg, .flac)
```

### Problems & Solutions

| Problem | Cause | Solution |
|---|---|---|
| **CORS errors on fetch()** | Some radio servers don't allow cross-origin requests | Buffer simply becomes unavailable (`setBufferAvailable(false)`). Playback continues normally via `<audio>` element which isn't subject to CORS. |
| **Blob playback triggers heartbeat reload** | Heartbeat thinks audio is dead because blob has finite duration | Heartbeat skips when `audio.src.startsWith('blob:')` |
| **Blob playback error triggers error toast** | Standard error handler fires on blob errors | Error handler ignores blob sources: `if (audio.src.startsWith('blob:')) return;` |
| **Memory grows unbounded** | No buffer size limit | `trimBuffer()` removes oldest chunks when total exceeds ~6MB |

---

## 12. Sleep Timer

**File**: `src/contexts/SleepTimerContext.tsx`

Simple context-based countdown:

```typescript
const SLEEP_TIMER_OPTIONS = [15, 30, 45, 60, 90, 120]; // minutes

// When timer reaches 0:
if (remainingSeconds === 0 && wasActiveRef.current) {
  if (isPlaying) togglePlay();  // Pause playback
  toast({ title: "💤 Sleep Timer", description: "Playback stopped" });
}
```

Uses `setInterval(1000)` for countdown. Cleanup on unmount.

---

## 13. Network Security

**File**: `android-auto/network_security_config.xml`

Many radio streams are **HTTP only** (no HTTPS). Android 9+ blocks cleartext traffic by default.

```xml
<network-security-config>
    <base-config cleartextTrafficPermitted="true">
        <trust-anchors>
            <certificates src="system" />
        </trust-anchors>
    </base-config>
</network-security-config>
```

Add to `AndroidManifest.xml`:
```xml
<application android:networkSecurityConfig="@xml/network_security_config" ...>
```

### Critical Rule

**Never force HTTPS on stream URLs.** This was the #1 cause of playback failures:
- v2.5.3 had `.replace('http://', 'https://')` on stream URLs → broke ~30% of stations
- v2.5.4 removed all HTTPS forcing on audio URLs
- Only **logo/artwork image URLs** are forced to HTTPS (for display, not streaming)

---

## 14. Deployment

**File**: `radiosphere_v1_2_1b.ps1` (PowerShell)

### What the Script Does

1. Generates/patches all native files (Java, XML, Kotlin)
2. Runs `npx cap sync android`
3. Patches `build.gradle` with required dependencies
4. Patches `AndroidManifest.xml` with permissions, services, meta-data
5. Copies resources (drawables, XML configs)
6. Builds APK via Gradle

### Required Android Dependencies (build.gradle)

```gradle
dependencies {
    implementation 'com.google.android.exoplayer:exoplayer-core:2.19.1'
    implementation 'com.google.android.exoplayer:exoplayer-ui:2.19.1'
    implementation 'androidx.media:media:1.7.0'
    implementation 'com.google.android.gms:play-services-cast-framework:21.4.0'
    implementation 'androidx.mediarouter:mediarouter:1.7.0'
}
```

### Code Shrinking / Obfuscation (R8) — mandatory for Google Play

Google Play flags bundles whose obfuscation coverage is under 25 % ("App optimization
below threshold"). RadioSphere 1.5.4 (28) shipped at **1 %** because the build script
guarded the R8 patch with `if ($GradleContent -notmatch 'buildTypes')` — Capacitor already
emits a `buildTypes { release { ... } }` block, so the guard never fired and
`minifyEnabled` was never set.

Since `radiosphere_v1_5_5.ps1`, the script **patches the existing release block**:

```gradle
buildTypes {
    release {
        minifyEnabled true
        shrinkResources true
        proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
    }
}
```

Rules of thumb:

- `android/app/proguard-rules.pro` is **regenerated on every build**. It must keep
  Capacitor plugins (loaded by reflection), `@JavascriptInterface` members, ExoPlayer /
  Media3, Cast `OptionsProvider`, Billing, In-App Review, Gson, enums and Parcelable
  creators — obfuscating any of those breaks playback, casting or purchases at runtime.
- The script prints an explicit `[OK] minifyEnabled = true` / `[ERREUR]` check after
  rewriting `build.gradle`. Never upload a bundle when that check fails.
- Upload `android/app/build/outputs/mapping/release/mapping.txt` to the Play Console
  (Quality > Crashes and ANRs > Deobfuscation files) so stack traces stay readable.
- Always smoke-test the **obfuscated release** build (audio, Chromecast, Android Auto,
  Premium purchase, equalizer) before submitting.



### Required Permissions

```xml
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.WAKE_LOCK" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />
<uses-permission android:name="android.permission.NEARBY_WIFI_DEVICES"
    android:usesPermissionFlags="neverForLocation" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
<uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />
```

---

### 15.14 Phantom Resume après déconnexion véhicule (v1.2.2)

#### Problème : L'audio reprend sur le téléphone après avoir coupé le moteur
**Symptôme** : En quittant Android Auto (moteur coupé, Bluetooth déconnecté), le téléphone relance automatiquement la dernière station locale — consommant données et batterie en arrière-plan.

**Causes racines (2)** :

1. **`RadioBrowserService.java` — `AUDIOFOCUS_GAIN`** : Quand le Bluetooth se déconnecte, Android rend l'audio focus au téléphone. Le handler appelait `player.play()` + `updatePlaybackState(PLAYING)`, relançant ExoPlayer automatiquement.

2. **`PlayerContext.tsx` — handler `vehicleDisconnected`** : L'audio HTML5 était mis en pause (`audio.pause()`) mais la source (`src`) restait chargée. Plusieurs mécanismes pouvaient alors relancer la lecture :
   - `keepAlive` (visibilitychange) — garde de 2s expire rapidement
   - `stalled`/`ended` handlers — garde de 3s expire aussi
   - `heartbeat` (10s interval) — peut déclencher `reloadStream`

**Solution** :

```java
// RadioBrowserService.java — AUDIOFOCUS_GAIN
case AudioManager.AUDIOFOCUS_GAIN:
    player.setVolume(1.0f);
    // v1.2.2: Do NOT auto-resume — prevents unwanted restart after vehicle disconnect
    break;
```

```typescript
// PlayerContext.tsx — vehicleDisconnected handler
const audio = audioRef.current;
audio.pause();
audio.removeAttribute('src');  // Empêche keepAlive/heartbeat/stalled de relancer
audio.load();                  // Force le reset du pipeline audio
stopSilentLoop();
```

**Fichiers impactés** :
- `android-auto/RadioBrowserService.java` (handler `AUDIOFOCUS_GAIN`)
- `src/contexts/PlayerContext.tsx` (listener `vehicleDisconnected`)

**Pourquoi `removeAttribute('src')` est nécessaire** : Sans cette ligne, l'élément `<audio>` conserve l'URL du flux. Tout appel à `.play()` (même involontaire via keepAlive ou heartbeat) relancerait immédiatement le streaming. En supprimant la source, ces mécanismes échouent silencieusement.

---

### 15.15 Audit Android Auto App Quality (v1.2.2)

Audit complet basé sur les [critères officiels Google](https://developer.android.com/docs/quality-guidelines/car-app-quality).

#### Conception graphique et interaction utilisateur

| ID | Critère | Status | Notes |
|----|---------|--------|-------|
| SA-1 | Pas d'éléments animés à l'écran | ✅ | Browse tree texte uniquement, pas de vidéo/graphismes animés |
| AD-1 | Pas de publicités textuelles | ✅ | Aucune pub affichée |
| IU-1 | Images limitées (pochette/icônes) | ✅ | Icônes de dossier retirées pour compatibilité max véhicules, pochette via `METADATA_KEY_ART_URI` uniquement |
| PC-1 | Catégorie autorisée uniquement | ✅ | `android:appCategory="audio"`, catégorie multimédia |
| VI-1 | Message si écran téléphone requis | ✅ | N/A — aucune interaction téléphone requise |
| AC-1 | Max 5 écrans pour une tâche | ✅ | Root → Catégorie → Station = 3 écrans max |
| ST-1 | Pas de texte défilant automatique | ✅ | Pas de marquee/scroll auto |
| VC-1 | Commandes vocales Google Assistant | ✅ | `onPlayFromSearch()` + `onSearch()` implémentés dans `RadioBrowserService` |
| DR-1 | Boutons répondent < 2 secondes | ✅ | Actions MediaSession synchrones |
| DR-2 | Lancement < 10 secondes | ✅ | Service MediaBrowserService léger |
| DR-3 | Contenu chargé < 10 secondes | ✅ | Timeout réseau 8s avec fallback API mirrors |
| VD-1 | Icônes et couleurs conformes contraste | ✅ | UI système Android Auto, pas de couleurs custom |
| VD-2 | Icônes blanches pour colorisation système | ✅ | Icônes de dossier retirées, icônes système utilisées |
| VD-3 | Couleurs optimisables par le système | ✅ | Pas de couleurs forcées |
| DO-1 | Compatible paysage et portrait | ✅ | `MediaBrowserServiceCompat` — UI gérée par le système |

#### Fonctionnalité

| ID | Critère | Status | Notes |
|----|---------|--------|-------|
| EP-1 | Fonctionnement conforme à la fiche Play Store | ✅ | Lecture radio en direct, favoris, récents, recherche |
| EP-2 | État restauré au redémarrage | ✅ | `onPrepare()` restaure métadonnées sans autoplay (MA-1 fix) |
| GB-1 | Boutons grisés non fonctionnels | ✅ | N/A — pas de boutons grisés |
| DD-1 | Canal audio navigation réservé | ✅ | N/A — app multimédia, pas de navigation |
| DD-2 | Vidéo arrêtée en conduite | ✅ | N/A — pas de vidéo |
| MA-1 | Pas de lecture automatique au démarrage | ✅ | **Corrigé v1.2.2** — `onPrepare()` ne lance plus `onPlay()`, restaure uniquement les métadonnées + état PAUSED |
| NA-1 | Pas de pubs via notifications | ✅ | Notification = contrôle lecture uniquement |
| IN-1 | Notifications pertinentes uniquement | ✅ | Notification foreground service lecture uniquement |
| SF-1 | Page d'accueil après connexion | ✅ | N/A — pas de login requis |
| CP-1 | Compatible x86_64 et ARM | ⚠️ | ExoPlayer supporte nativement les deux — vérifier `abiFilters` dans `build.gradle` |

#### Correctifs appliqués suite à l'audit

**MA-1 — Lecture automatique (v1.2.2)** :
```java
// AVANT (non conforme) :
@Override public void onPrepare() { onPlay(); }

// APRÈS (conforme MA-1) :
@Override public void onPrepare() {
    if (currentStation != null) {
        // Restaure métadonnées + notification sans lancer la lecture
        mediaSession.setMetadata(...);
        startAsForeground(currentStation.name, false);
    }
    updatePlaybackState(PlaybackStateCompat.STATE_PAUSED);
}
```

**DD (Driver Distraction) — `willPauseWhenDucked` (v1.2.2)** : Voir §15.12.

**Phantom Resume — déconnexion véhicule (v1.2.2)** : Voir §15.14.

**Fichiers impactés** :
- `android-auto/RadioBrowserService.java` (onPrepare, AUDIOFOCUS_GAIN)
- `src/contexts/PlayerContext.tsx` (vehicleDisconnected handler)
- `radiosphere_v1_2_1b.ps1` (synchronisé)

---

## Detailed Project Structure & Component Reference

### Root-Level Architecture

```
src/
├── main.tsx                 # Entry point — renders App into #root
├── App.tsx                  # Provider tree + React Router setup
├── App.css                  # Minimal overrides (body, scrollbar hiding)
├── index.css                # Design system tokens (HSL variables), animations, global styles
├── vite-env.d.ts            # Vite type declarations
│
├── pages/                   # Top-level views (one per tab or route)
├── components/              # Reusable UI components
├── contexts/                # React Contexts (global state)
├── hooks/                   # Custom hooks
├── services/                # External API clients
├── plugins/                 # Capacitor plugin bridges (TS side)
├── i18n/                    # Translation strings
├── types/                   # TypeScript interfaces
├── utils/                   # Utility functions
└── assets/                  # Static images (logos, genre artwork, placeholders)

android-auto/                # Native Java files (copied into Android project by deploy script)
archives/                    # Historical PowerShell deploy scripts
docs/                        # Privacy policy, Cast receiver HTML
```

---

### Pages (`src/pages/`)

| File | Role | Notes |
|------|------|-------|
| **`Index.tsx`** | Main tab container | Gère la navigation par onglets (Home, Search, Library, Settings). C'est la seule route React Router (`/`). Contient le `MiniPlayer`, le `BottomNav`, et le dialogue de confirmation de sortie. |
| **`HomePage.tsx`** | Feed principal | Affiche les genres (cartes illustrées), les tendances, et les découvertes hebdomadaires. Utilise `ScrollableRow` pour le défilement horizontal. |
| **`SearchPage.tsx`** | Recherche | Barre de recherche + filtres par pays et par genre. Résultats via `RadioService`. |
| **`LibraryPage.tsx`** | Bibliothèque | Liste compacte des stations sauvegardées, avec quatre classements en sections dépliables : initiale A-Z/#, pays, genre principal et collection Premium (dont « Sans collection »). Les sections A-Z sont ouvertes par défaut ; les autres modes démarrent refermés. « Tout ouvrir » et « Tout fermer » sont disponibles pour chaque classement ; `src/lib/favoriteGroups.ts` contient les règles pures de regroupement. |
| **`SettingsPage.tsx`** | Paramètres | Langue, volume, guide utilisateur, réinitialisation des données, version de l'app. |
| **`PremiumPage.tsx`** | Upsell Premium | Présentation des fonctionnalités premium (Sleep Timer, TimeBack Machine) + bouton d'achat via `BillingPlugin`. |
| **`WelcomePage.tsx`** | Onboarding | Écran de bienvenue au premier lancement. Demande les permissions (notifications, localisation Cast). Affiché une seule fois (flag `localStorage`). |
| **`NotFound.tsx`** | 404 | Page de fallback (rarement atteinte car route unique). |

---

### Components (`src/components/`)

#### Lecteur Audio

| Composant | Rôle | Détails techniques |
|-----------|------|--------------------|
| **`FullScreenPlayer.tsx`** | Lecteur plein écran | Affiché en overlay (`Sheet` Radix). Badge LIVE centré avec glow dynamique (vert en lecture, rouge à l'arrêt). Artwork réduit de 25% pour aérer. Le titre utilise un `ResizeObserver` pour déclencher un défilement marquee si le texte déborde. Contrôles : play/pause, favori, volume slider, Cast, Sleep Timer, TimeBack Machine. |
| **`MiniPlayer.tsx`** | Barre de lecture compacte | Fixé en bas, au-dessus du `BottomNav`. Affiche artwork miniature + nom de station + bouton play/pause + visualiseur. Clic → ouvre le `FullScreenPlayer`. Visible uniquement si `currentStation !== null`. |
| **`AudioVisualizer.tsx`** | Barres animées | Barres verticales avec animations CSS staggerées (durées et délais différents par barre). 3 tailles : `small` (4 barres, 16px), `medium` (5 barres, 24px), `large` (9 barres, 40px). Affiché uniquement quand `isPlaying === true`. |
| **`CastButton.tsx`** | Bouton Chromecast | 3 modes d'affichage : `launcher` (élément `<google-cast-launcher>` du Cast SDK web), `native` (bouton custom pour Capacitor APK), `fallback` (icône grisée + tooltip pour navigateurs non-Chrome). Injecte du CSS dans le Shadow DOM du `<google-cast-launcher>`. |
| **`TimebackMachine.tsx`** | Interface time-shift | Contrôles de seek-back (30s, 1min, 2min, 5min), indicateur Live/Time-shifted, bouton enregistrement avec animation cassette. Utilise `StreamBufferContext`. |
| **`CassetteAnimation.tsx`** | Animation cassette | SVG animé d'une cassette avec bobines qui tournent (`isSpinning`), point rouge clignotant en enregistrement (`isRecording`). Affiche le logo de la station sur la cassette. Deux tailles : `small` et `large`. |
| **`SleepTimerIndicator.tsx`** | Badge Sleep Timer | Pastille flottante en haut à droite avec icône lune pulsante + compte à rebours. Bouton ✕ pour annuler. Visible uniquement si le timer est actif. |

#### Navigation & Layout

| Composant | Rôle | Détails techniques |
|-----------|------|--------------------|
| **`BottomNav.tsx`** | Barre de navigation bas | 4 onglets (Home, Search, Library, Settings) avec icônes Lucide. L'onglet actif a un indicateur visuel (couleur primary). Émet `onTabChange(tabId)` vers `Index.tsx`. |
| **`NavLink.tsx`** | Lien de navigation | Wrapper autour de `react-router-dom`'s `NavLink` avec support `activeClassName`. Utilisé en interne (pas dans la nav principale qui est tab-based). |
| **`ScrollableRow.tsx`** | Ligne défilante horizontale | Conteneur avec détection de scroll (flèches gauche/droite visibles si contenu déborde). Utilisé pour les rangées de genres et de stations sur la HomePage. |

#### Stations & Contenu

| Composant | Rôle | Détails techniques |
|-----------|------|--------------------|
| **`StationCard.tsx`** | Carte de station | Deux modes : **normal** (carte carrée avec artwork, nom, pays, bouton favori) et **compact** (ligne horizontale avec artwork miniature). La carte active a un border `primary` et affiche l'`AudioVisualizer` au lieu du bouton play. |
| **`SmartArtwork.tsx`** | Image de station | Fallback vers la sphère simplifiée fournie par `src/lib/stationArtwork.ts` si le logo est absent ou en erreur. |
| **`GenreAnimations.tsx`** | Map des images de genres | Export d'un objet `genreImageMap` associant chaque genre (rock, jazz, electronic, etc.) à son image importée depuis `src/assets/genres/`. 24 genres couverts. |

#### Modales & Dialogues

| Composant | Rôle | Détails techniques |
|-----------|------|--------------------|
| **`UserGuideModal.tsx`** | Mode d'emploi | Dialogue accordéon avec sections : Home, Search, Favoris, Settings, Permissions, Sleep Timer, Recorder, Android Auto, Cast. Inclut un bouton "Relancer l'écran d'accueil" et "Réinitialiser les permissions". Sections premium marquées avec badge 👑. |
| **`ExitConfirmDialog.tsx`** | Confirmation de sortie | `AlertDialog` Radix demandant confirmation avant de quitter l'app via `Capacitor App.exitApp()`. Déclenché par le bouton retour Android. |
| **`TesterThankYouModal.tsx`** | Remerciement testeurs | Dialogue affiché pour les beta testeurs avec lien `mailto:` pour demander un code premium gratuit. |
| **`RadioSphereLogo.tsx`** | Logo SVG | Composant SVG inline du logo RadioSphere (sphère avec gradient + ondes radio). Utilise les CSS variables `--primary` pour s'adapter au thème. Paramètre `size` configurable. |

---

### Contexts (`src/contexts/`)

| Context | Provider | Rôle | State clé |
|---------|----------|------|-----------|
| **`PlayerContext`** | `PlayerProvider` | Moteur audio global | `currentStation`, `isPlaying`, `isBuffering`, `volume`, `isFullScreen` + intégration Cast complète |
| **`FavoritesContext`** | `FavoritesProvider` | Favoris & récents | `favorites[]`, `recents[]` + sync vers SharedPreferences Android via `RadioAutoPlugin` |
| **`LanguageContext`** | `LanguageProvider` | Internationalisation | `language`, `t()` function, 5 langues (FR/EN/ES/DE/JA) |
| **`StreamBufferContext`** | `StreamBufferProvider` | TimeBack Machine | `chunks[]`, `isBufferAvailable`, `isRecording`, `seekBack()`, `startRecording()` |
| **`SleepTimerContext`** | `SleepTimerProvider` | Sleep Timer | `isActive`, `remainingSeconds`, `startTimer()`, `cancelTimer()` |
| **`PremiumContext`** | `PremiumProvider` | Statut Premium | `isPremium`, `purchasePremium()`, `restorePurchases()` |

---

### Hooks (`src/hooks/`)

| Hook | Rôle |
|------|------|
| **`useCast.ts`** | Gestion Chromecast complète (dual-path web/native). Retourne `isCasting`, `startCast()`, `stopCast()`, `loadMedia()`, `castUiMode`, `castInitState`. |
| **`useFavorites.ts`** | Opérations favorites (toggle, check). Wrapper autour de `FavoritesContext`. |
| **`useWeeklyDiscoveries.ts`** | Suggestions hebdomadaires basées sur les genres favoris. Cache localStorage avec TTL 7 jours. |
| **`useBackButton.ts`** | Gestion du bouton retour Android (Capacitor `App.addListener('backButton')`). |
| **`use-mobile.tsx`** | Détection viewport mobile via `matchMedia('(max-width: 768px)')`. |
| **`use-toast.ts`** | Hook toast (Radix Toast). |

---

### Services, Plugins & Utils

| Fichier | Rôle |
|---------|------|
| **`services/RadioService.ts`** | Client API radio-browser.info. Système de miroirs, rotation, blacklisting, timeout 5s, validation JSON. |
| **`plugins/RadioAutoPlugin.ts`** | Bridge Capacitor → `RadioAutoPlugin.java`. Sync favoris/récents/playback vers SharedPreferences. |
| **`plugins/BillingPlugin.ts`** | Bridge Capacitor → Billing Java. `purchasePremium()`, `queryPurchases()`, `restorePurchases()`. |
| **`utils/permissions.ts`** | `requestAllPermissions()` — demande notifications + localisation (Cast) via Capacitor plugins. |
| **`i18n/translations.ts`** | Objet `translations` avec toutes les clés pour 5 langues. |
| **`types/radio.ts`** | Interface `RadioStation` (id, name, streamUrl, logo, country, tags, etc.). |

---

### Native Files (`android-auto/`)

| Fichier | Rôle | Lignes |
|---------|------|--------|
| **`RadioBrowserService.java`** | MediaBrowserServiceCompat + ExoPlayer. Browse tree (Top/Favoris/Récents), voice search, résolution URL, protocol fallback, notification MediaStyle. Service dual-mode : Android Auto + miroir WebView. | ~1120 |
| **`RadioAutoPlugin.java`** | Plugin Capacitor natif. Reçoit favoris/récents/état de lecture du WebView, stocke dans SharedPreferences, notifie le service. Singleton statique pour le bridge notification → JS. | ~150 |
| **`CastPlugin.java`** | Plugin Capacitor natif. Initialise Cast SDK, gère permissions (NEARBY_WIFI_DEVICES), session listener, MediaRouter callback, résolution de flux avant envoi au Cast, détection MIME. | ~540 |
| **`CastOptionsProvider.java`** | Configuration Cast SDK. Retourne `DEFAULT_MEDIA_RECEIVER_APPLICATION_ID`. Requis par le manifest. | ~26 |
| **`MediaToggleReceiver.java`** | BroadcastReceiver pour le bouton play/pause de la notification. Route le signal vers `RadioAutoPlugin.notifyToggleFromNotification()` → event JS. | ~32 |
| **`network_security_config.xml`** | Autorise le trafic HTTP cleartext (requis pour les flux radio non-HTTPS). | ~8 |
| **`AndroidManifest-snippet.xml`** | Snippet à fusionner dans le manifest : permissions, services, receivers, meta-data. | ~90 |
| **`res/xml/automotive_app_desc.xml`** | Déclaration Android Auto (media app capability). | ~3 |
| **`res/drawable/station_placeholder.jpg`** | Image fallback pour les stations sans logo sur Android Auto. | — |

---

### Assets (`src/assets/`)

```
assets/
├── genres/                      # 24 images de genres (512x512 PNG)
│   ├── rock.png, jazz.png, electronic.png, ...
│   └── 60s.png, 70s.png, 80s.png, 90s.png
├── new-radio-logo.png           # Logo principal de l'app
├── radio-sphere-logo.png        # Logo alternatif
├── station-placeholder.webp.asset.json  # Pointeur CDN de la sphère ronde transparente (v1.8.5)
└── tbm-logo.webp                 # Logo TimeBack Machine
```

---

## 15. Troubleshooting & Known Native Issues (The Gotchas)

> **Master Reference** — Cette section capitalise sur tous les problèmes natifs difficiles rencontrés et résolus.
> Format : **Problème** → **Cause technique** → **Solution implémentée**.
> Réutilisable tel quel pour toute app sœur (Podcast Sphere, NightSphere, etc.).

---

### 15.1 Android Auto — Synchronisation des états

#### Problème : L'état play/pause sur l'écran du véhicule ne correspond pas à l'état réel du lecteur
**Cause** : `MediaSessionCompat` et `ExoPlayer` ont chacun leur propre notion d'état. Si `updatePlaybackState()` n'est pas appelé à chaque transition (play, pause, buffering, error, stop), l'UI du véhicule affiche un état périmé. De plus, `onIsPlayingChanged()` peut fire avant `onPlaybackStateChanged()`, créant un flicker.

**Solution** :
```java
// Appeler updatePlaybackState() à CHAQUE transition ExoPlayer
private final Player.Listener playerListener = new Player.Listener() {
    @Override
    public void onPlaybackStateChanged(int playbackState) {
        switch (playbackState) {
            case Player.STATE_BUFFERING:
                updatePlaybackState(PlaybackStateCompat.STATE_BUFFERING);
                startBufferingTimeout(); // Timeout 8s → protocol fallback
                break;
            case Player.STATE_READY:
                cancelBufferingTimeout();
                if (player.isPlaying()) {
                    updatePlaybackState(PlaybackStateCompat.STATE_PLAYING);
                    startAsForeground(currentStation.name, true); // Mise à jour notif
                }
                break;
            case Player.STATE_ENDED:
                updatePlaybackState(PlaybackStateCompat.STATE_STOPPED);
                break;
        }
    }
    @Override
    public void onIsPlayingChanged(boolean isPlaying) {
        // Redondant mais NÉCESSAIRE : certains véhicules ne réagissent qu'à ça
        updatePlaybackState(isPlaying ? STATE_PLAYING : STATE_PAUSED);
        startAsForeground(currentStation.name, isPlaying);
    }
};
```

**Leçon** : Toujours implémenter BOTH `onPlaybackStateChanged` ET `onIsPlayingChanged`. Certains systèmes d'infodivertissement ne réagissent qu'à l'un des deux.

---

#### Problème : Changement de station = gel de l'interface pendant 5-10 secondes
**Cause** : Le player ExoPlayer précédent est encore en train de bufferer quand on lance une nouvelle station. Les callbacks de l'ancien flux interfèrent avec le nouveau.

**Solution** : Cycle de nettoyage forcé + identifiant de séquence :
```java
private final AtomicInteger playbackRequestSeq = new AtomicInteger(0);

private void playStation(StationData station) {
    final int requestSeq = playbackRequestSeq.incrementAndGet();
    
    // CRITIQUE : Nettoyer l'ancien flux AVANT de lancer le nouveau
    forceResetPlayerForSwitch(); // stop + clearMediaItems + cancel timeout
    
    new Thread(() -> {
        String resolvedUrl = resolveStreamUrlSafely(station.streamUrl);
        handler.post(() -> {
            // Ignorer si une requête plus récente a été faite
            if (requestSeq != playbackRequestSeq.get()) return;
            
            forceResetPlayerForSwitch(); // Double nettoyage par sécurité
            player.setMediaItem(MediaItem.fromUri(resolvedUrl));
            player.prepare();
            player.play();
        });
    }).start();
}

private void forceResetPlayerForSwitch() {
    cancelBufferingTimeout();
    player.setPlayWhenReady(false);
    player.pause();
    player.stop();
    player.clearMediaItems();
}
```

**Leçon** : `player.stop()` seul ne suffit PAS. Il faut `clearMediaItems()` puis re-`prepare()`. Et le `playbackRequestSeq` est indispensable pour ignorer les résultats de résolutions asynchrones obsolètes.

---

#### Problème : AudioFocus — la reprise automatique après un appel téléphonique relance la mauvaise source
**Cause** : `AUDIOFOCUS_GAIN` dans le listener relance automatiquement `player.play()`, même si l'utilisateur avait mis en pause manuellement avant l'appel.

**Solution** : Dans RadioBrowserService, on relance toujours (c'est le comportement attendu en voiture). Mais côté WebView (`PlayerContext.tsx`), on utilise un garde temporel :
```typescript
// pausedAtRef stocke le timestamp de la dernière pause manuelle
const pausedAtRef = useRef<number>(0);

// Dans keepAlive (visibilitychange) :
const recentPause = Date.now() - pausedAtRef.current < 2000;
if (isPlayingRef.current && !recentPause) {
    audio.play(); // Reprendre seulement si pas de pause manuelle récente
}
```

**Leçon** : Le côté natif (voiture) et le côté WebView ont des stratégies AudioFocus DIFFÉRENTES. En voiture, la reprise est toujours souhaitée. Sur le téléphone, il faut respecter l'intention de l'utilisateur.

---

### 15.2 Android Auto — Affichage du contenu dynamique

#### Problème : Les caractères accentués français (é, è, ê, à, ç) s'affichent comme des carrés □ sur certains écrans de véhicule
**Cause** : Le compilateur Java encode les chaînes littérales selon le charset du fichier source. Si le fichier `.java` n'est pas en UTF-8, ou si le pipeline de build re-encode, les caractères non-ASCII sont corrompus.

**Solution** : Utiliser systématiquement des séquences d'échappement Unicode :
```java
// ❌ NE JAMAIS FAIRE
items.add(buildBrowsableItem(RECENTS_ID, "Récents", "Dernières stations écoutées"));

// ✅ TOUJOURS FAIRE
items.add(buildBrowsableItem(RECENTS_ID, "R\u00e9cents", "Derni\u00e8res stations \u00e9cout\u00e9es"));
// \u00e9 = é, \u00e8 = è, \u00e0 = à, \u00ea = ê, \u00f4 = ô, \u00e7 = ç
```

**Table de référence rapide** :
| Caractère | Escape | Caractère | Escape |
|-----------|--------|-----------|--------|
| é | `\u00e9` | è | `\u00e8` |
| ê | `\u00ea` | ë | `\u00eb` |
| à | `\u00e0` | â | `\u00e2` |
| ô | `\u00f4` | î | `\u00ee` |
| ù | `\u00f9` | û | `\u00fb` |
| ç | `\u00e7` | — | — |

---

#### Problème : Icône brisée (carré blanc ou croix) à côté des dossiers dans le browse tree
**Cause** : Certains systèmes d'infodivertissement tentent de charger l'URI d'icône même si elle est `null` ou vide, ce qui provoque un crash silencieux de l'élément.

**Solution** : Ne PAS mettre d'icône sur les éléments de type `FLAG_BROWSABLE` (dossiers) :
```java
private MediaBrowserCompat.MediaItem buildBrowsableItem(String mediaId, String title, String subtitle) {
    MediaDescriptionCompat desc = new MediaDescriptionCompat.Builder()
        .setMediaId(mediaId)
        .setTitle(title)
        .setSubtitle(subtitle)
        // PAS de .setIconUri() — intentionnellement omis
        .build();
    return new MediaBrowserCompat.MediaItem(desc, MediaBrowserCompat.MediaItem.FLAG_BROWSABLE);
}
```

Pour les éléments `FLAG_PLAYABLE` (stations), toujours fournir un fallback :
```java
Uri artworkUri;
if (station.logo != null && !station.logo.isEmpty()) {
    artworkUri = Uri.parse(station.logo.replace("http://", "https://"));
} else {
    artworkUri = Uri.parse("android.resource://" + getPackageName() + "/drawable/station_placeholder");
}
```

---

#### Problème : Les métadonnées (titre, artiste) ne se mettent pas à jour sur l'écran du véhicule lors d'un changement de station
**Cause** : `mediaSession.setMetadata()` doit être appelé AVANT `updatePlaybackState()` pour que l'UI du véhicule capte les nouvelles métadonnées. Certains systèmes ignorent les métadonnées si l'état est déjà `PLAYING`.

**Solution** : Ordre strict dans `playStation()` :
```java
// 1. D'abord les métadonnées
mediaSession.setMetadata(metadata);
// 2. Puis l'état (BUFFERING d'abord, PLAYING quand prêt)
updatePlaybackState(PlaybackStateCompat.STATE_BUFFERING);
// 3. L'état passera à PLAYING dans onPlaybackStateChanged(STATE_READY)
```

---

### 15.3 Android Auto — Contrôles physiques et tactiles

#### Problème : Les boutons play/pause du volant ou de l'écran tactile ne font rien
**Cause** : Le `MediaSessionCompat.Callback` ne déclare pas les actions supportées dans le `PlaybackStateCompat`. Android Auto affiche les boutons selon le bitmask `actions` du PlaybackState.

**Solution** : Déclarer explicitement TOUTES les actions supportées :
```java
private void updatePlaybackState(int state) {
    long actions = PlaybackStateCompat.ACTION_PLAY
        | PlaybackStateCompat.ACTION_PAUSE
        | PlaybackStateCompat.ACTION_STOP
        | PlaybackStateCompat.ACTION_SKIP_TO_NEXT
        | PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS
        | PlaybackStateCompat.ACTION_PLAY_FROM_SEARCH
        | PlaybackStateCompat.ACTION_PLAY_FROM_MEDIA_ID;

    mediaSession.setPlaybackState(new PlaybackStateCompat.Builder()
        .setActions(actions)
        .setState(state, PLAYBACK_POSITION_UNKNOWN, 1.0f)
        .build());
}
```

**Et implémenter les callbacks correspondants** :
```java
private final MediaSessionCompat.Callback mediaSessionCallback = new MediaSessionCompat.Callback() {
    @Override public void onPlay() { /* requestAudioFocus + player.play() */ }
    @Override public void onPause() { /* player.pause() */ }
    @Override public void onStop() { /* player.stop() + abandonAudioFocus() */ }
    @Override public void onSkipToNext() { /* ... */ }
    @Override public void onSkipToPrevious() { /* ... */ }
    @Override public void onPlayFromSearch(String query, Bundle extras) { /* ... */ }
    @Override public void onPlayFromMediaId(String mediaId, Bundle extras) { /* ... */ }
};
```

**Piège** : Si `onPlay()` ne fait pas `requestAudioFocus()` AVANT `player.play()`, certains véhicules n'émettent aucun son (le focus reste sur le système Bluetooth/FM).

---

#### Problème : L'app n'apparaît pas dans la liste Android Auto
**Cause** : Pour les APK sideloadés (non Google Play), Android Auto bloque par défaut les sources inconnues.

**Solution en dev/test** :
1. Ouvrir l'app Android Auto sur le téléphone
2. Aller dans Paramètres → taper 10x sur la version pour activer le mode développeur
3. Menu "⋮" en haut → Paramètres du développeur → activer **"Sources inconnues"**
4. Redémarrer l'app Android Auto ou le service

**Note** : Ce problème n'existe PAS pour les APK signés et publiés sur Google Play.

---

#### Problème : Le foreground service crash sur Android 14+ (API 34)
**Cause** : Android 14 exige `FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK` dans l'appel à `startForeground()`. Sans le flag, le système tue le service.

**Solution** :
```java
// AndroidManifest.xml
<service android:name=".RadioBrowserService"
    android:foregroundServiceType="mediaPlayback" ... />

// Java — Appel conditionnel
if (Build.VERSION.SDK_INT >= 34) {
    startForeground(NOTIFICATION_ID, notification,
        android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
} else {
    startForeground(NOTIFICATION_ID, notification);
}
```

**Piège** : `startForeground()` DOIT être appelé AVANT `requestAudioFocus()`, sinon Android 14 peut tuer le service avant même qu'il ne commence à jouer.

---

### 15.4 Chromecast — Découverte d'appareils

#### Problème : Aucun Chromecast trouvé sur Android 13+ (API 33)
> **Obsolète depuis la v1.7.6** : `ACCESS_FINE_LOCATION` est retirée (règle Google Play). Voir « Native Permissions ».

**Cause** : Android 13 a ajouté la permission `NEARBY_WIFI_DEVICES` comme requirement pour le scan mDNS. Sans elle, le Cast SDK ne découvre aucun appareil, même avec les permissions de localisation.

**Solution** : Demander les DEUX permissions simultanément :
```java
// AndroidManifest.xml
<uses-permission android:name="android.permission.NEARBY_WIFI_DEVICES"
    android:usesPermissionFlags="neverForLocation" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />

// Runtime check (CastPlugin.java)
private boolean hasDiscoveryPermissions() {
    if (Build.VERSION.SDK_INT >= 33) {
        boolean nearby = checkSelfPermission("NEARBY_WIFI_DEVICES") == GRANTED;
        boolean fine = checkSelfPermission("ACCESS_FINE_LOCATION") == GRANTED;
        return nearby && fine; // Les DEUX sont nécessaires !
    }
    return checkSelfPermission("ACCESS_FINE_LOCATION") == GRANTED
        || checkSelfPermission("ACCESS_COARSE_LOCATION") == GRANTED;
}
```

**Piège critique** : `neverForLocation` dans le manifest ne dispense PAS de demander `ACCESS_FINE_LOCATION`. Le Cast SDK utilise les deux en interne pour le scan mDNS.

---

#### Problème : Le Cast SDK n'est pas initialisé quand React monte
**Cause** : Le script `cast_sender.js` est chargé en `async`. Si React monte avant la fin du chargement, `window.cast` est `undefined`.

**Solution** : Bridge script dans `index.html` + triple détection dans `useCast.ts` :
```html
<!-- index.html — AVANT le script React -->
<script>
  window.__castSdkReady = false;
  window['__onGCastApiAvailable'] = function(isAvailable) {
    window.__castSdkReady = true;
    window.dispatchEvent(new Event('castSdkReady'));
  };
</script>
<script src="https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1" async></script>
```

```typescript
// useCast.ts — Triple vérification
// 1. SDK déjà disponible au mount ?
if (window.cast?.framework || window.__castSdkReady) {
    initWebCastContext();
}
// 2. Callback standard du Cast SDK
window.__onGCastApiAvailable = (isAvailable) => { ... };
// 3. Event DOM custom du bridge
window.addEventListener("castSdkReady", handleBridgeEvent);
// 4. Safety timeout (10s) → mode fallback
setTimeout(() => { if (!webInitDone) setCastUiMode("fallback"); }, 10000);
```

---

### 15.5 Chromecast — Synchronisation lecteur React ↔ récepteur Cast

#### Problème : Le son sort du téléphone ET du Chromecast simultanément
**Cause** : Quand une session Cast démarre, l'audio local (`globalAudio`) n'est pas automatiquement suspendu.

**Solution** : Suspension explicite dans `PlayerContext.play()` :
```typescript
if (isCasting) {
    const audio = audioRef.current;
    audio.pause();           // Stopper l'audio local
    stopSilentLoop();        // Stopper le keep-alive
    stopHeartbeat();         // Stopper le watchdog
    
    // Envoyer au Cast uniquement
    castLoadMedia(station);
    
    // MAIS mettre à jour l'UI comme si on jouait
    setState(s => ({ ...s, isPlaying: true }));
    updateMediaSession(station, true); // Lock screen montre toujours l'info
    return; // ← CRUCIAL : ne PAS continuer vers la lecture locale
}
```

Et côté natif, le `CastPlugin` émet des événements `localAudioControl` :
```java
// Session Cast démarre → pauseLocal
JSObject data = new JSObject();
data.put("action", "pauseLocal");
notifyListeners("localAudioControl", data);

// Session Cast termine → resumeLocal
data.put("action", "resumeLocal");
notifyListeners("localAudioControl", data);
```

---

#### Problème : Le Chromecast ne peut pas lire les URLs `.m3u` ou `.pls`
**Cause** : Le récepteur Cast (même le Default Media Receiver) ne sait pas parser les fichiers playlist. Il attend une URL de flux audio directe.

**Solution** : Résolution côté natif AVANT l'envoi au Cast SDK :
```java
// CastPlugin.loadMedia() — Thread background
new Thread(() -> {
    // 1. Suivre les redirections (jusqu'à 5)
    String resolved = followRedirects(streamUrl, 5);
    
    // 2. HEAD request pour Content-Type
    String contentType = headRequest(resolved);
    
    // 3. Si c'est un playlist, parser pour extraire l'URL
    if (isM3u(contentType, resolved)) {
        resolved = parseM3uPlaylist(resolved); // Première ligne non-commentaire
    } else if (isPls(contentType, resolved)) {
        resolved = parsePlsPlaylist(resolved); // File1=...
    }
    
    // 4. Détecter le MIME type pour le Cast
    String mime = detectMimeType(resolved);
    // audio/mpeg, audio/aac, audio/ogg, application/x-mpegurl
    
    // 5. Envoyer au Cast avec timeout de 8s sur la résolution
    MediaInfo mediaInfo = new MediaInfo.Builder(resolved)
        .setStreamType(STREAM_TYPE_LIVE)
        .setContentType(mime) // PAS "audio/*" générique
        .build();
}).start();
```

**Piège** : Ne JAMAIS utiliser `audio/*` comme MIME type. Certains récepteurs Cast le rejettent. Toujours détecter le type réel.

---

### 15.6 Bridge Capacitor — Désynchronisation DOM React ↔ Contrôles natifs

#### Problème : Le bouton pause de la notification Android ne fait rien, ou relance la lecture au lieu de la mettre en pause
**Cause** : Le `BroadcastReceiver` de la notification (`MediaToggleReceiver`) envoie un signal "toggle" générique. Mais `isPlayingRef.current` dans React n'est pas synchronisé si le state a été mis à jour via `setState()` sans mettre à jour la ref.

**Solution** : `isPlayingRef` est mis à jour de façon SYNCHRONE dans les handlers, pas dans un `useEffect` :
```typescript
const handlePlay = useCallback(() => {
    isPlayingRef.current = true;  // ← Synchrone, avant tout
    audio.play();
    setState(s => ({ ...s, isPlaying: true }));
    notifyNativePlaybackState(station, true);
    updateMediaSession(station, true); // ← Oblige la notif à se rafraîchir
}, []);

const handlePause = useCallback(() => {
    isPlayingRef.current = false;  // ← Synchrone, avant tout
    pausedAtRef.current = Date.now(); // ← Garde temporel anti-reprise
    audio.pause();
    setState(s => ({ ...s, isPlaying: false }));
    notifyNativePlaybackState(station, false);
    updateMediaSession(station, false);
    // Nettoyer les retry timers pour empêcher une reprise automatique
    if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
    }
}, []);
```

**Piège majeur** : Si `isPlayingRef` est mis à jour dans un `useEffect(() => { isPlayingRef.current = state.isPlaying }, [state.isPlaying])`, il y a un délai d'un render cycle. Pendant ce délai, un toggle natif peut lire le mauvais état et faire l'inverse de ce qu'on veut.

---

#### Problème : Le bouton play de la notification semble cliquable mais ne réagit pas
**Cause** : Le `PendingIntent` du bouton pointe vers un `BroadcastReceiver` qui n'a pas de listener enregistré, OU le listener a été garbage collecté.

**Solution** : Architecture avec `RadioAutoPlugin` comme singleton statique :
```java
// RadioAutoPlugin.java
private static RadioAutoPlugin activeInstance;

@Override
public void load() {
    activeInstance = this; // Référence statique
}

public void notifyToggleFromNotification() {
    // Émet un event JS que PlayerContext écoute
    notifyListeners("mediaToggle", new JSObject());
}

// MediaToggleReceiver.java (appelé par le broadcast de la notif)
@Override
public void onReceive(Context context, Intent intent) {
    RadioAutoPlugin plugin = RadioAutoPlugin.getActiveInstance();
    if (plugin != null) {
        plugin.notifyToggleFromNotification();
    }
}
```

```typescript
// PlayerContext.tsx — Enregistrement du listener
RadioAutoPlugin.addListener('mediaToggle', () => {
    if (isPlayingRef.current) {
        handlePause();
    } else {
        handlePlay();
    }
});
```

---

#### Problème : `navigator.mediaSession` disparaît après mise en background prolongée
**Cause** : Le garbage collector d'Android WebView peut nettoyer les handlers MediaSession si l'activité est en arrière-plan trop longtemps.

**Solution** : Re-register les handlers à chaque retour au premier plan, et mettre à jour explicitement `playbackState` :
```typescript
const keepAlive = () => {
    if (document.visibilityState === 'visible') {
        setTimeout(() => {
            if (isPlayingRef.current && !recentPause) {
                audio.play().catch(() => {});
                startSilentLoop();
                if ('mediaSession' in navigator) {
                    navigator.mediaSession.playbackState = 'playing';
                    // Les handlers sont réenregistrés via useEffect
                }
            }
        }, 500); // 500ms de délai : la WebView a besoin de temps pour se restaurer
    }
};
document.addEventListener('visibilitychange', keepAlive);
```

---

### 15.7 Background Audio — Maintenir la boucle JS active

#### Problème : L'audio s'arrête après ~30 secondes en arrière-plan sur Android
**Cause** : Android WebView suspends JavaScript execution quand l'app passe en arrière-plan, ce qui tue le heartbeat, le silent loop, et les retry handlers.

**Solution** : Trois mécanismes combinés (un seul ne suffit pas) :

**1. Silent Audio Loop** — Trompe le système en faisant croire qu'il y a une lecture active :
```typescript
const SILENCE_DATA_URI = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBI...";
const silentAudio = new Audio();
silentAudio.loop = true;
silentAudio.volume = 0.01;  // 1% — inaudible mais actif
silentAudio.src = SILENCE_DATA_URI;
// Démarré avec la lecture, arrêté sur pause
```

**2. WakeLock API** — Empêche la mise en veille de l'écran :
```typescript
wakeLockRef.current = await navigator.wakeLock.request('screen');
// Relâché sur pause
```

**3. Foreground Service natif** — `RadioBrowserService` avec `FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK` maintient le process Android vivant. La notification est obligatoire.

**Piège** : Le Silent Audio Loop DOIT être un fichier WAV base64 inline, pas une URL réseau. Si c'est une URL, le navigateur pourrait la dropper en mode économie de données.

---

### 15.8 Problèmes de notification Android

#### Problème : Impossible de personnaliser la police ou d'ajouter un marquee (défilement) sur le titre de la notification
**Cause** : Les notifications Android standard via `NotificationCompat` ne supportent qu'un layout prédéfini. La personnalisation de police ou l'ajout d'un défilement carousel n'est techniquement pas possible sans un `RemoteViews` custom avec un layout XML natif.

**Solution** : Accepter la limitation. Utiliser `MediaStyle` qui gère automatiquement l'affichage :
```java
.setStyle(new MediaStyle()
    .setMediaSession(mediaSession.getSessionToken())
    .setShowActionsInCompactView(0)) // Index du bouton toggle
```

Les boutons d'action s'affichent obligatoirement SOUS le contenu (c'est une contrainte système Android, pas un bug).

---

#### Problème : La notification de lecture disparaît après quelques minutes
**Cause** : `navigator.mediaSession.playbackState` n'est pas mis à jour côté JS, donc Android considère la session comme inactive et retire la notification.

**Solution** : Mettre à jour `playbackState` dans TOUS les handlers :
```typescript
// Dans handlePlay :
navigator.mediaSession.playbackState = 'playing';
// Dans handlePause :
navigator.mediaSession.playbackState = 'paused';
// Dans updateMediaSession :
navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
```

Et masquer les contrôles non pertinents pour éviter la confusion :
```typescript
navigator.mediaSession.setActionHandler('seekbackward', null);
navigator.mediaSession.setActionHandler('seekforward', null);
navigator.mediaSession.setActionHandler('previoustrack', null);
navigator.mediaSession.setActionHandler('nexttrack', null);
```

---

### 15.9 Streams Radio — Résolution et protocoles

#### Problème : ~30% des stations ne jouent pas
**Cause** (v2.5.3) : Le code forçait HTTPS sur toutes les URLs de flux (`url.replace('http://', 'https://')`). Beaucoup de serveurs radio ne supportent PAS HTTPS.

**Solution** (v2.5.4) : Supprimer TOUT forçage HTTPS sur les URLs audio. Ne forcer HTTPS que pour les images (logos) :
```typescript
// ❌ JAMAIS
const streamUrl = station.streamUrl.replace('http://', 'https://');

// ✅ TOUJOURS
const streamUrl = station.streamUrl; // Tel quel
const logoUrl = station.logo?.replace('http://', 'https://'); // Images seulement
```

Et dans `network_security_config.xml`, autoriser le trafic clair :
```xml
<network-security-config>
    <base-config cleartextTrafficPermitted="true">
        <trust-anchors><certificates src="system" /></trust-anchors>
    </base-config>
</network-security-config>
```

---

#### Problème : Le stream buffere indéfiniment sur certaines stations
**Cause** : L'URL fournie est un playlist `.m3u` ou `.pls`, pas un flux audio direct. Ni ExoPlayer ni le Cast SDK ne savent les parser automatiquement dans tous les cas.

**Solution** : Résolution en 4 étapes avec timeout de 8 secondes :
1. Suivre les redirections HTTP (max 5, avec `User-Agent: RadioSphere/1.0`)
2. HEAD request pour détecter le `Content-Type`
3. Si playlist → parser et extraire la première URL
4. Si timeout → fallback sur l'URL brute

Si ça buffere encore après 8s → tenter le protocole alternatif (HTTP ↔ HTTPS).

---

### 15.10 Divers — Pièges spécifiques à Capacitor

#### Problème : `registerPlugin()` appelé deux fois = crash silencieux
**Cause** : Si le plugin est importé dans deux fichiers différents avec chacun un `registerPlugin()`, Capacitor crée deux instances et les événements sont routés vers la mauvaise.

**Solution** : Toujours utiliser un singleton lazy :
```typescript
let CastPluginInstance: CastPluginInterface | null = null;
function getCastPlugin(): CastPluginInterface {
    if (!CastPluginInstance) {
        CastPluginInstance = registerPlugin<CastPluginInterface>("CastPlugin");
    }
    return CastPluginInstance;
}
```

---

#### Problème : Les appels plugin fonctionnent en dev mais pas en prod (APK)
**Cause** : Le plugin n'est pas enregistré dans `MainActivity.java` / `MainActivity.kt`.

**Solution** : Toujours enregistrer dans `onCreate()` :
```kotlin
// MainActivity.kt
override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    registerPlugin(RadioAutoPlugin::class.java)
    registerPlugin(CastPlugin::class.java)
}
```

---

#### Problème : Les gardes `isCapacitorAndroid()` empêchent le test en browser
**Cause** : Tous les appels natifs sont wrappés dans `if (!isCapacitorAndroid()) return;`, ce qui est correct en prod mais empêche de tester la logique en dev.

**Solution** : C'est le comportement voulu. Les fonctions native retournent silencieusement en browser (pas d'erreur). Le log `[RadioAuto] ... not available (expected in browser)` confirme que c'est normal. Ne jamais retirer ces gardes.

```typescript
function isCapacitorAndroid(): boolean {
    try {
        return !!(window as any).Capacitor?.isNativePlatform?.() &&
               (window as any).Capacitor?.getPlatform?.() === 'android';
    } catch {
        return false; // Sécurité : jamais de crash
    }
}
```

---

## Summary of Critical Lessons

1. **Never force HTTPS on radio stream URLs** — ~30% of stations are HTTP-only
2. **Global Audio element outside React** — must survive re-renders
3. **Silent audio loop for Android background** — WebView will kill audio otherwise
4. **Cast SDK bridge in index.html** — must capture availability before React mounts
5. **Android 13+ needs NEARBY_WIFI_DEVICES** — without it, no Chromecast discovery
6. **Unicode escapes for French text on car screens** — Java string encoding issue
7. **Resolve .m3u/.pls before sending to Cast/ExoPlayer** — they can't parse playlists
8. **8-second timeout on stream resolution** — some servers hang forever
9. **Protocol fallback (HTTP ↔ HTTPS)** — if one fails after 8s buffering, try the other
10. **radio-browser.info mirrors need validation** — always check for HTML/Cloudflare walls
11. **isPlayingRef must be updated synchronously** — not in useEffect, or native toggles desync
12. **startForeground() BEFORE requestAudioFocus()** — Android 14+ kills the service otherwise
13. **Double forceResetPlayerForSwitch() on station change** — prevents ghost callbacks from old stream
14. **playbackRequestSeq pattern** — ignore stale async results when user switches stations rapidly
15. **pausedAtRef guard (2-3s)** — prevents keepAlive/stalled handlers from overriding intentional pause
16. **AUDIO_BECOMING_NOISY + vehicleDisconnected** — forces total silence on vehicle disconnect, syncs station to React

---

### 15.11 Désynchronisation d'état à la déconnexion du véhicule (v2.5.3)

#### Problème : Coupure moteur → le téléphone continue de jouer l'ancienne station dans la poche
**Cause** : Lorsque la voiture se déconnecte (Bluetooth/USB), Android émet `ACTION_AUDIO_BECOMING_NOISY`. Sans interception, le flux ExoPlayer natif s'arrête mais la WebView React conserve son ancien état (`isPlaying: true` + ancienne station). Le `keepAlive` handler (visibilitychange) ou le heartbeat relancent alors l'audio HTML5 avec la station qui était active *avant* la connexion Android Auto.

**Solution** — 3 couches synchronisées :

**1. Native — BroadcastReceiver dans RadioBrowserService.onCreate()** :
```java
noisyReceiver = new BroadcastReceiver() {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (AudioManager.ACTION_AUDIO_BECOMING_NOISY.equals(intent.getAction())) {
            player.pause();
            updatePlaybackState(PlaybackStateCompat.STATE_PAUSED);
            updateMirrorNotification(currentStation.name, false, cachedMirrorArtwork);
            notifyJsVehicleDisconnected(); // → event Capacitor
        }
    }
};
registerReceiver(noisyReceiver, new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY));
```

**2. Plugin bridge — RadioAutoPlugin.notifyListenersExternal()** :
```java
// Méthode publique car notifyListeners() est protected dans Capacitor Plugin
public void notifyListenersExternal(String eventName, JSObject data) {
    notifyListeners(eventName, data);
}
```

**3. React — PlayerContext écoute `vehicleDisconnected`** :
```typescript
RadioAutoPlugin.addListener('vehicleDisconnected', (data) => {
  audio.pause();           // Force HTML5 pause
  stopSilentLoop();        // Arrête le WAV anti-kill
  isPlayingRef.current = false;
  pausedAtRef.current = Date.now(); // Bloque keepAlive/heartbeat

  if (data?.stationId) {
    // Sync la station venue de la voiture dans le state React
    setState(s => ({ ...s, currentStation: syncedStation, isPlaying: false }));
  }
});
```

**Résultat** : Coupure moteur = silence total + interface React à jour avec la dernière station écoutée dans la voiture.

**Piège associé** : Ne pas oublier `unregisterReceiver()` dans `onDestroy()`, sinon fuite de receiver et crash potentiel.

---

## Alphabetical Error & Keyword Index

> Recherche rapide par mot-clé. Chaque entrée pointe vers la section concernée.

| Mot-clé | Problème | Section |
|---------|----------|---------|
| **AbortController** | Timeout 5s sur les requêtes radio-browser.info | §4 Radio Data Source |
| **ACCESS_FINE_LOCATION** | Requis en combinaison avec NEARBY_WIFI_DEVICES pour Cast sur Android 13+ | §15.4 Chromecast — Découverte |
| **ACTION_SKIP_TO_NEXT** | Masqué côté JS (MediaSession null handler) mais actif côté service natif | §15.3 Contrôles physiques |
| **AudioFocus** | Reprise automatique après appel téléphonique, conflit focus Bluetooth/FM | §15.1 Sync états, §15.3 Contrôles |
| **AUDIO_BECOMING_NOISY** | Déconnexion BT/USB véhicule → doit forcer pause ExoPlayer + notifier JS | §15.11 Déconnexion véhicule |
| **audio/* (MIME)** | MIME générique rejeté par certains récepteurs Cast | §9 Chromecast, §15.5 Playlists Cast |
| **background audio** | Audio coupé après ~30s en arrière-plan sur Android WebView | §5 Audio Engine, §15.7 Background |
| **blob URL** | Heartbeat/error handler déclenchés par les URLs blob (TimeBack Machine) | §5 Audio Engine, §11 TimeBack |
| **BroadcastReceiver** | Notification toggle ne fonctionne pas (listener non enregistré) | §15.6 Bridge Capacitor |
| **buffering timeout** | Stream bloqué en buffering indéfiniment | §15.9 Streams, §8 Android Auto |
| **Cast SDK race condition** | `window.cast` undefined au mount React | §9 Chromecast, §15.4 Découverte |
| **castSdkReady** | Event DOM custom pour signaler la disponibilité du Cast SDK | §9 Chromecast |
| **clearMediaItems()** | Nécessaire en plus de `stop()` pour éviter les ghost callbacks | §15.1 Sync états |
| **cleartext HTTP** | Trafic HTTP bloqué par défaut sur Android 9+ | §13 Network Security |
| **Cloudflare wall** | Miroir radio-browser retourne du HTML au lieu de JSON | §4 Radio Data Source |
| **CORS** | Fetch streaming échoue sur certains serveurs radio (TimeBack Machine) | §11 TimeBack Machine |
| **DEFAULT_MEDIA_RECEIVER** | App ID Cast `CC1AD845` pour tests universels | §9 Chromecast |
| **detectMimeType()** | Détection du type audio par extension URL (.aac, .ogg, .mp3) | §9 Chromecast, §15.5 Cast |
| **ducking** | Volume réduit à 0.2 pendant perte transitoire d'AudioFocus | §8 Android Auto |
| **ExoPlayer** | Lecteur natif pour Android Auto (indépendant de la WebView) | §8 Android Auto |
| **FLAG_BROWSABLE** | Éléments de dossier sans icône pour éviter les images brisées | §15.2 Affichage dynamique |
| **followRedirects()** | Suivi manuel de 5 redirections HTTP avec User-Agent custom | §8, §9, §15.9 |
| **FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK** | Obligatoire Android 14+ (API 34), crash sans le flag | §15.3 Foreground service |
| **forceResetPlayerForSwitch()** | Double appel nécessaire pour éviter les callbacks fantômes | §15.1 Sync états |
| **globalAudio** | Instance Audio créée hors React (module-level), survit aux re-renders | §5 Audio Engine |
| **google-cast-launcher** | Custom element du Cast SDK web, injection CSS via Shadow DOM | CastButton.tsx |
| **heartbeat watchdog** | Intervalle 10s vérifiant si le stream est mort | §5 Audio Engine |
| **HTTPS forcing** | Cause #1 d'échec de lecture (~30% stations cassées en v2.5.3) | §13 Network Security, §15.9 |
| **isCapacitorAndroid()** | Garde empêchant les appels natifs en browser (comportement voulu) | §7 Capacitor, §15.10 |
| **isPlayingRef** | DOIT être mis à jour de façon synchrone (pas dans useEffect) | §15.6 Bridge Capacitor |
| **keepAlive** | Handler visibilitychange avec délai 500ms et garde pausedAtRef 2s | §5 Audio Engine, §15.7 |
| **m3u / pls** | Playlists non parsées → buffering infini sur Cast/ExoPlayer | §8, §9, §15.5, §15.9 |
| **MediaBrowserServiceCompat** | Service Android Auto (browse tree + ExoPlayer) | §8 Android Auto |
| **MediaMetadata** | Ordre strict : setMetadata() AVANT updatePlaybackState() | §15.2 Affichage dynamique |
| **mediaSession.playbackState** | Doit être mis à jour dans TOUS les handlers (play, pause, stop) | §15.8 Notifications |
| **MediaSession disappears** | GC de la WebView nettoie les handlers après background prolongé | §15.6 Bridge Capacitor |
| **MediaStyle notification** | Layout non personnalisable (pas de marquee, boutons sous le contenu) | §15.8 Notifications |
| **mediaToggle event** | Signal Capacitor du BroadcastReceiver vers PlayerContext JS | §15.6 Bridge Capacitor |
| **mirror blacklisting** | Miroir radio-browser blacklisté 60s après échec | §4 Radio Data Source |
| **NEARBY_WIFI_DEVICES** | Permission Android 13+ obligatoire pour scan mDNS/Cast | §9, §15.4 Chromecast |
| **network_security_config.xml** | Autorise trafic cleartext HTTP pour flux radio | §13 Network Security |
| **notifyChildrenChanged()** | Rafraîchit le browse tree Android Auto en temps réel | §8 Android Auto |
| **notifyJsVehicleDisconnected()** | Envoie event `vehicleDisconnected` au JS lors de la déconnexion BT/USB | §15.11 Déconnexion véhicule |
| **notifyListenersExternal()** | Wrapper public pour `notifyListeners()` (protected dans Capacitor Plugin) | §15.11 Déconnexion véhicule |
| **notifyNativePlaybackState()** | Envoie l'état de lecture du JS vers le service natif | §7, §15.6 |
| **onIsPlayingChanged** | Callback ExoPlayer parfois seul à déclencher l'UI du véhicule | §15.1 Sync états |
| **pausedAtRef** | Garde temporel (2-3s) contre les reprises non sollicitées | §5, §15.1, §15.6 |
| **PendingIntent** | Bouton notification pointe vers un BroadcastReceiver | §15.6, §15.8 |
| **playbackRequestSeq** | Identifiant de séquence pour ignorer les résolutions de flux obsolètes | §15.1 Sync états |
| **protocol fallback** | Bascule HTTP ↔ HTTPS après 8s de buffering | §8, §15.9 Streams |
| **registerPlugin() double** | Crash silencieux si appelé deux fois → utiliser singleton lazy | §15.10 Capacitor |
| **requestAudioFocus()** | DOIT être appelé APRÈS startForeground() sur Android 14+ | §15.3 Foreground |
| **resolveStreamUrl()** | Résolution en 4 étapes : redirections → HEAD → parse playlist → fallback | §8, §9, §15.9 |
| **retryTimerRef** | Timer de retry (stalled/ended) nettoyé sur chaque pause volontaire | §5 Audio Engine |
| **SharedPreferences** | Pont de données WebView → service natif (favoris, récents, état) | §8 Android Auto |
| **silent audio loop** | WAV base64 en boucle à 1% volume, maintient le process Android vivant | §5, §15.7 Background |
| **startForeground()** | Doit inclure FOREGROUND_SERVICE_TYPE sur API 34+ | §15.3 Foreground |
| **station_placeholder** | Image fallback obligatoire dans `res/drawable/` pour Android Auto | §15.2 Affichage |
| **Unicode escapes** | `\u00e9` pour é, `\u00e8` pour è — évite les carrés □ sur écrans véhicule | §15.2 Affichage dynamique |
| **Unknown Sources** | Paramètre développeur Android Auto requis pour APK sideloadés | §15.3 Contrôles, §8 Android Auto |
| **vehicleDisconnected** | Event Capacitor émis à la déconnexion BT/USB → force silence total dans React | §15.11 Déconnexion véhicule |
| **willPauseWhenDucked** | Doit être `true` pour conformité Google — pause l'audio quand le micro est actif | §15.12 Driver Distraction |
| **PendingPurchasesParams** | Builder obligatoire Billing Library v6+ — `enableOneTimeProducts()` requis | §15.13 Billing Library |
| **Phantom Resume** | Audio qui reprend sur le téléphone après déconnexion véhicule — causé par AUDIOFOCUS_GAIN + src non vidée | §15.14 Phantom Resume |
| **removeAttribute('src')** | Supprime la source audio HTML5 pour empêcher toute reprise involontaire par keepAlive/heartbeat | §15.14 Phantom Resume |
| **MA-1 (autoplay)** | `onPrepare()` ne doit pas appeler `onPlay()` — restaurer métadonnées + PAUSED uniquement | §15.15 Audit Android Auto |
| **Car App Quality** | Audit complet des critères Google SA-1 à CP-1 pour conformité Android Auto | §15.15 Audit Android Auto |
| **visibilitychange** | Événement utilisé pour relancer l'audio au retour au premier plan | §5, §15.7 |
| **WakeLock** | `navigator.wakeLock.request('screen')` — empêche la mise en veille | §5 Audio Engine |
| **__onGCastApiAvailable** | Callback global du Cast SDK, capturé par le bridge index.html | §9 Chromecast |

---

### 15.12 Google Play Review — Driver Distraction (v1.2.2)

#### Problème : Rejet Google Play — "Driver distraction: app does not pause or reduce volume while microphone is active"
**Cause** : Le `AudioFocusRequest` était configuré avec `setWillPauseWhenDucked(false)`. Quand Google Assistant ou la recherche vocale Android Auto activait le micro, le système envoyait `AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK` et l'app réduisait le volume à 20% au lieu de mettre en pause. Google considère cela comme une distraction pour le conducteur.

**Solution** :
```java
// RadioBrowserService.java — requestAudioFocus()
audioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
    .setOnAudioFocusChangeListener(audioFocusChangeListener)
    .setWillPauseWhenDucked(true)  // ← CRITICAL: was false
    .build();
```

**Explication** : Avec `setWillPauseWhenDucked(true)`, Android convertit automatiquement `AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK` en `AUDIOFOCUS_LOSS_TRANSIENT`, ce qui déclenche la pause complète du player via le listener existant. L'audio reprend proprement sur `AUDIOFOCUS_GAIN`.

**Fichiers impactés** :
- `android-auto/RadioBrowserService.java` (ligne ~183)
- Script PS1 `radiosphere_v1_2_1b.ps1` (ligne ~837)

**Conformité** : [Auto App Quality Guidelines — Driver Distraction](https://developer.android.com/docs/quality-guidelines/car-app-quality)

---

### 15.13 Google Play Review — Billing Library Obsolescence (v1.2.1)

#### Problème : Rejet Google Play — "Your app uses an obsolete version of the Play Billing Library"
**Cause** : Le `BillingPlugin.java` utilisait la Billing Library v5.x qui ne supportait pas `PendingPurchasesParams`. Google exige la v6+ (puis v7+) avec le nouveau builder pattern.

**Solution** :
```java
// BillingPlugin.java — initBilling()
// AVANT (v5.x — rejeté) :
BillingClient.newBuilder(context)
    .enablePendingPurchases()
    .setListener(this)
    .build();

// APRÈS (v7.1.0 — conforme) :
BillingClient.newBuilder(context)
    .enablePendingPurchases(
        PendingPurchasesParams.newBuilder()
            .enableOneTimeProducts()
            .build()
    )
    .setListener(this)
    .build();
```

**Dépendance Gradle** :
```gradle
implementation 'com.android.billingclient:billing:7.1.0'
```

**Fichiers impactés** :
- `BillingPlugin.java` (méthode `initBilling()`)
- `android/app/build.gradle` (dépendance billing)

**Note** : Google impose des deadlines strictes pour la migration de la Billing Library. Vérifier régulièrement les [release notes](https://developer.android.com/google/play/billing/release-notes).

---

## 17. Sister App Bootstrap Guide

> Guide pas-à-pas pour créer une application sœur (ex: **PodcastSphere**, **NightSphere**) en réutilisant l'architecture RadioSphere. Conçu pour un projet Lovable + Capacitor Android.

---

### 17.1 Phase 1 — Scaffold du projet Lovable

1. **Créer un nouveau projet Lovable** (vierge ou depuis un template React).
2. **Copier la structure de base** depuis RadioSphere :

| Copier tel quel | Adapter | Ne PAS copier |
|---|---|---|
| `src/components/ui/*` (shadcn) | `src/types/radio.ts` → renommer en `podcast.ts` / `nightlife.ts` | `src/services/RadioService.ts` (logique métier spécifique) |
| `src/hooks/use-mobile.tsx` | `src/contexts/PlayerContext.tsx` (adapter le type de média) | `src/assets/genres/*` (images spécifiques radio) |
| `src/hooks/useBackButton.ts` | `src/contexts/FavoritesContext.tsx` (adapter le modèle) | `archives/*` (historique PowerShell) |
| `src/lib/utils.ts` | `src/components/MiniPlayer.tsx` (changer l'UI) | `radiosphere_*.ps1` |
| `src/components/BottomNav.tsx` | `src/components/FullScreenPlayer.tsx` (adapter au contenu) | `android-auto/` (recréer from scratch) |
| `src/components/ExitConfirmDialog.tsx` | `src/pages/Index.tsx` (point d'entrée, adapter les tabs) | |
| `src/components/ScrollableRow.tsx` | `src/i18n/translations.ts` (nouvelles clés) | |
| `src/contexts/LanguageContext.tsx` | `index.html` (meta, titre, Cast SDK si besoin) | |
| `src/contexts/SleepTimerContext.tsx` | `tailwind.config.ts` + `src/index.css` (nouveau thème) | |

3. **Installer les mêmes dépendances critiques** :
```bash
npm install @capacitor/core @capacitor/app @capacitor/browser framer-motion lucide-react
npm install -D @capacitor/cli
```

---

### 17.2 Phase 2 — Adapter le modèle de données

**RadioSphere** utilise `RadioStation` comme type pivot. L'app sœur doit définir son propre type.

```typescript
// PodcastSphere — src/types/podcast.ts
export interface Podcast {
  id: string;
  title: string;
  author: string;
  feedUrl: string;       // RSS feed (remplace streamUrl)
  artworkUrl: string;    // Remplace logo
  description: string;
  categories: string[];  // Remplace tags
  language: string;
  episodeCount: number;
}

export interface Episode {
  id: string;
  podcastId: string;
  title: string;
  audioUrl: string;      // URL directe du MP3/AAC
  duration: number;      // Secondes (les radios n'ont pas de durée)
  publishDate: string;
  description: string;
}
```

**Différence clé** : Un podcast a une durée finie → le `PlayerContext` doit gérer `currentTime`, `duration`, `seekTo()`. RadioSphere n'a aucune de ces notions (flux infini).

---

### 17.3 Phase 3 — Adapter le PlayerContext

Le `PlayerContext` est le cœur de l'app. Voici ce qui change :

| Concept RadioSphere | Équivalent Podcast/Night | Action |
|---|---|---|
| `currentStation` | `currentEpisode` / `currentTrack` | Renommer |
| `streamUrl` (flux infini) | `audioUrl` (fichier fini) | Ajouter seek, progress |
| `isBuffering` | `isBuffering` | Identique |
| `togglePlay()` | `togglePlay()` | Identique |
| `openFullScreen()` | `openFullScreen()` | Identique |
| Pas de `duration` | `duration` + `currentTime` | **Ajouter** |
| Pas de `seekTo()` | `seekTo(seconds)` | **Ajouter** |
| `audioRef.current.src = url` | Identique | Identique |
| `silent audio loop` (keep-alive) | Idem si lecture background | **Copier tel quel** |
| `isPlayingRef` (sync native) | Idem | **Copier tel quel** |
| `pausedAtRef` (guard 2-3s) | Peut être simplifié (pas de flux live) | Adapter |

**Code critique à conserver** (copier-coller) :
- Le mécanisme `isPlayingRef.current` mis à jour de manière synchrone dans les handlers
- Le silent audio loop (WAV base64) pour maintenir le process en background
- La logique `visibilitychange` pour relancer l'audio au retour foreground
- Le `WakeLock` request/release

---

### 17.4 Phase 4 — Nouveau thème visuel

**Règle absolue** : Ne jamais réutiliser le même thème. Chaque app doit avoir une identité visuelle distincte.

```css
/* PodcastSphere — index.css */
:root {
  --primary: 24 95% 53%;        /* Orange chaud */
  --primary-foreground: 0 0% 100%;
  --accent: 24 30% 20%;
  --background: 30 10% 6%;      /* Noir chaud */
  --foreground: 30 10% 95%;
}

/* NightSphere — index.css */
:root {
  --primary: 270 80% 60%;       /* Violet néon */
  --primary-foreground: 0 0% 100%;
  --accent: 320 70% 50%;        /* Rose néon */
  --background: 260 30% 5%;     /* Noir froid */
  --foreground: 260 10% 95%;
}
```

**Checklist thème** :
- [ ] Toutes les couleurs dans `index.css` via tokens HSL
- [ ] `tailwind.config.ts` étendu avec les mêmes tokens
- [ ] Aucune couleur hardcodée dans les composants (`text-white` → `text-foreground`)
- [ ] Dark mode par défaut (identique à RadioSphere)
- [ ] Nouveau logo dans `src/assets/` (ne jamais réutiliser `radio-sphere-logo.png`)
- [ ] Nouveau `favicon.ico` + `apple-touch-icon.png` dans `public/`

---

### 17.5 Phase 5 — Configuration Capacitor

```bash
npx cap init
```

**capacitor.config.ts** — Points d'attention :

```typescript
const config: CapacitorConfig = {
  appId: 'com.fhm.podcastsphere',  // ⚠️ UNIQUE par app sur le Play Store
  appName: 'PodcastSphere',
  webDir: 'dist',
  server: {
    url: 'https://VOTRE-PREVIEW-ID.lovableproject.com?forceHideBadge=true',
    cleartext: true,
  },
};
```

**⚠️ PIÈGE #1 — applicationId** :
- Chaque app DOIT avoir un `appId` unique (`com.fhm.podcastsphere`, `com.fhm.nightsphere`)
- Ce ID est **définitif** une fois publié sur le Play Store — impossible à changer
- Il détermine l'arborescence Java : `android/app/src/main/java/com/fhm/podcastsphere/`

**⚠️ PIÈGE #2 — Répertoire Java** :
- Tous les fichiers `.java` / `.kt` natifs doivent refléter le package
- `RadioBrowserService` → `PodcastBrowserService` (renommer classe ET fichier)
- `CastOptionsProvider` → même nom mais package différent
- Les `<service>` et `<receiver>` dans `AndroidManifest.xml` doivent pointer vers le bon package

---

### 17.6 Phase 6 — Plugins Capacitor natifs

**Quoi réutiliser, quoi réécrire** :

| Plugin RadioSphere | Réutilisable ? | Adaptation nécessaire |
|---|---|---|
| `RadioAutoPlugin.ts` (bridge JS) | ✅ Structure | Renommer en `PodcastAutoPlugin.ts`, adapter les méthodes |
| `RadioAutoPlugin.java` (natif) | ⚠️ Partiel | Adapter les clés SharedPreferences, les types de données |
| `BillingPlugin.ts` | ✅ Tel quel | Changer le product ID (`rs_premium_lifetime` → `ps_premium_lifetime`) |
| `CastPlugin.java` | ✅ Presque tel quel | Changer le Cast App ID, adapter le receiver HTML |
| `CastOptionsProvider.java` | ✅ Tel quel | Changer le package uniquement |
| `MediaToggleReceiver.java` | ✅ Tel quel | Changer le package et l'action d'intent |

**⚠️ PIÈGE #3 — Intent actions** :
Les BroadcastReceiver utilisent des actions d'intent avec le package name :
```java
// RadioSphere
"com.fhm.radiosphere.MEDIA_TOGGLE"

// PodcastSphere — DOIT être différent
"com.fhm.podcastsphere.MEDIA_TOGGLE"
```
Si deux apps partagent la même action, leurs BroadcastReceivers vont interférer.

---

### 17.7 Phase 7 — Android Auto (si applicable)

**PodcastSphere** : Oui, Android Auto est pertinent (écoute de podcasts en voiture).
**NightSphere** : Non, probablement pas nécessaire (app de vie nocturne).

**Adaptation du MediaBrowserService** :

```
RadioBrowserService (Radio)          PodcastBrowserService (Podcast)
├── ROOT                             ├── ROOT
│   ├── __FAVORITES__                │   ├── __SUBSCRIPTIONS__
│   ├── __RECENTS__                  │   ├── __IN_PROGRESS__
│   ├── __GENRES__                   │   ├── __CATEGORIES__
│   │   ├── rock                     │   │   ├── technology
│   │   ├── jazz                     │   │   ├── comedy
│   │   └── ...                      │   │   └── ...
│   └── (search results)             │   └── (search results)
```

**Différence critique** : Un podcast a des épisodes. Le browse tree doit avoir un niveau supplémentaire :
```
__SUBSCRIPTIONS__ → [Podcast A] → [Episode 1, Episode 2, ...]
```
Cela nécessite un `onLoadChildren()` à deux niveaux au lieu d'un seul.

---

### 17.8 Phase 8 — Chromecast (si applicable)

**Fichiers à adapter** :

1. **`public/cast-receiver.html`** — Adapter pour le type de contenu :
   - Radio : flux infini, pas de barre de progression
   - Podcast : fichier fini, barre de progression, seek
   - Night : probablement pas de Cast

2. **Cast App ID** — Enregistrer un nouveau receiver sur la [Google Cast Developer Console](https://cast.google.com/publish/)

3. **Résolution de playlist** — Si le service source utilise des `.m3u`/`.pls`, réutiliser la logique `resolveStreamUrl()` de RadioSphere **telle quelle**. C'est un piège récurrent.

---

### 17.9 Phase 9 — Checklist de validation finale

Avant de builder l'APK :

- [ ] **Package unique** : `appId` dans `capacitor.config.ts` ≠ RadioSphere
- [ ] **Arborescence Java** : tous les fichiers dans `com/fhm/podcastsphere/` (pas `radiosphere`)
- [ ] **AndroidManifest.xml** : toutes les références de package mises à jour
- [ ] **Intent actions** : actions de broadcast uniques par app
- [ ] **Product IDs** : IDs de facturation Google Play uniques
- [ ] **Cast App ID** : receiver enregistré séparément
- [ ] **Icônes** : launcher icon, notification icon, station_placeholder tous remplacés
- [ ] **Thème** : aucune couleur RadioSphere résiduelle
- [ ] **network_security_config.xml** : copié si l'app utilise des flux HTTP
- [ ] **Foreground Service** : type déclaré dans le Manifest si lecture audio
- [ ] **NEARBY_WIFI_DEVICES** : permission déclarée si Cast activé
- [ ] **Silent audio loop** : inclus dans PlayerContext si lecture background requise
- [ ] **`npx cap sync android`** exécuté après chaque modification

---

### 17.10 Pièges récurrents — Mémo rapide

| # | Piège | Conséquence si ignoré | Temps perdu estimé |
|---|---|---|---|
| 1 | Même `appId` que RadioSphere | Rejet Play Store ou écrasement de l'app existante | 2-4h |
| 2 | Oublier de renommer les intent actions | Les notifications d'une app contrôlent l'autre | 1-2h |
| 3 | Copier `index.html` sans changer le Cast App ID | Cast se connecte au receiver RadioSphere | 30min |
| 4 | Garder les couleurs HSL de RadioSphere | App visuellement identique, confusion utilisateur | 1h |
| 5 | Ne pas copier `network_security_config.xml` | Tous les flux HTTP bloqués silencieusement | 2-3h |
| 6 | Oublier `FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK` | Crash sur Android 14+ au démarrage du service | 1-2h |
| 7 | `registerPlugin()` appelé deux fois | Crash silencieux, plugin inaccessible | 1h |
| 8 | SharedPreferences avec les mêmes clés | Données croisées entre apps si installées sur le même appareil | 2h |
| 9 | Oublier le silent audio loop | Audio coupé après 30s-2min en background | 1-2h |
| 10 | Ne pas adapter le browse tree AA | Crash ou arbre vide dans Android Auto | 2-3h |

### Station details & opaque equalizer — v1.8.6 (49)

`StationInfoModal` uses an on-demand TanStack Query and `fetchStationDetails` with existing Radio Browser mirror failover, fetching the full UUID record. All returned fields remain available in four readable sections; network failure retains known station details with an explicit notice. `EqualizerModal` now uses Radix Dialog with a solid theme-token surface, excluding Premium glass transparency. Playback logic and equalizer gains are unchanged. Release packaging for that version: `archives/radiosphere_v1_8_6.ps1`, preserved unchanged.

### Android optimization — v1.8.7 (50)

Active packaging: `radiosphere_v1_8_7.ps1`. The Gradle patch replaces `proguard-android.txt` even when the generated release block already references `proguard-rules.pro`, then validates the optimized default file. Existing reflection keep rules and AGP version remain unchanged. `RadioBrowserService` evicts only reusable artwork cache entries on memory-trim / low-memory callbacks; it does not recycle images still used by the notification, widget or media session, nor stop audio. Android compilation and actual Play Console optimization percentages remain device/AAB checks. Release is prepared without immediate upload.
