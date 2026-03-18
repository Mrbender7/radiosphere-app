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
  es: { ... }, de: { ... }, ja: { ... }
};
```

### 5 Languages
`en`, `fr`, `es`, `de`, `ja`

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
| `RadioAutoPlugin` | `src/plugins/RadioAutoPlugin.ts` | `android-auto/RadioAutoPlugin.java` | Sync favorites/recents to SharedPreferences for Android Auto |
| `CastPlugin` | `src/hooks/useCast.ts` (inline) | `android-auto/CastPlugin.java` | Chromecast discovery, session management, media loading |
| `BillingPlugin` | `src/plugins/BillingPlugin.ts` | (separate) | Google Play Billing for premium purchase |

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

---

## 8. Android Auto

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
- **Sleep Timer**: Configurable countdown (15/30/45/60/90/120 min), auto-pause
- **TimeBack Machine**: 5-minute stream buffer + recording (up to 10 min)

---

## 11. TimeBack Machine (Stream Buffer)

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

## Quick Reference: File Map

```
src/
├── App.tsx                          # Provider tree + routing
├── index.css                        # Design tokens + global styles
├── main.tsx                         # Entry point
├── pages/
│   ├── Index.tsx                    # Main tab container
│   ├── HomePage.tsx                 # Home feed
│   ├── SearchPage.tsx               # Search + country/genre filters
│   ├── LibraryPage.tsx              # Favorites + recents
│   ├── SettingsPage.tsx             # Settings panel
│   ├── PremiumPage.tsx              # Premium upsell
│   └── WelcomePage.tsx              # First-launch onboarding
├── contexts/
│   ├── PlayerContext.tsx            # Audio engine + Cast integration
│   ├── FavoritesContext.tsx         # Favorites + recents (localStorage)
│   ├── LanguageContext.tsx          # i18n
│   ├── StreamBufferContext.tsx      # TimeBack Machine
│   ├── SleepTimerContext.tsx        # Sleep timer
│   └── PremiumContext.tsx           # Premium state + billing
├── services/
│   └── RadioService.ts             # radio-browser.info API client
├── hooks/
│   ├── useCast.ts                   # Chromecast hook (web + native)
│   ├── useFavorites.ts              # Favorites operations
│   └── useWeeklyDiscoveries.ts      # Weekly station suggestions
├── plugins/
│   ├── RadioAutoPlugin.ts           # Android Auto bridge
│   └── BillingPlugin.ts             # Google Play Billing bridge
├── components/
│   ├── FullScreenPlayer.tsx         # Expanded player view
│   ├── MiniPlayer.tsx               # Bottom mini player bar
│   ├── TimebackMachine.tsx          # Time-shift UI
│   └── CastButton.tsx              # Chromecast button
└── i18n/
    └── translations.ts             # All translation strings

android-auto/
├── RadioBrowserService.java        # MediaBrowserService + ExoPlayer
├── RadioAutoPlugin.java            # Capacitor plugin (sync data)
├── CastPlugin.java                 # Capacitor plugin (Chromecast)
├── CastOptionsProvider.java        # Cast SDK config
├── MediaToggleReceiver.java        # Notification play/pause broadcast
├── network_security_config.xml     # Allow HTTP cleartext
├── res/xml/automotive_app_desc.xml # Android Auto declaration
└── README-SETUP.md                 # Native setup guide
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
