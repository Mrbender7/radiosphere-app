

## Plan: Create `about.md` — Complete Technical Reference

Create a single comprehensive file `about.md` at the project root that serves as a **technical knowledge base** for reproducing or debugging this app (or a similar one). The document will be structured as follows:

### Structure

1. **Overview** — What RadioSphere is, high-level architecture
2. **Core Stack** — React 18, Vite 5, TypeScript, Tailwind CSS, shadcn/ui (Radix), React Query, React Router, Framer Motion
3. **Fonts & Design** — Inter (body), Poppins (headings), Noto Sans JP (Japanese), dark theme only (CSS variables)
4. **Radio Data Source** — radio-browser.info API: mirror system with fallback rotation, blacklisting, timeout, dynamic mirror discovery, JSON validation (HTML/Cloudflare wall detection)
5. **Audio Engine (Web)** — Global `Audio` element surviving React lifecycle, silent audio loop trick for Android WebView keep-alive, heartbeat watchdog (10s), stalled/ended auto-retry (3 attempts), WakeLock API, MediaSession API for lock screen controls, visibilitychange recovery
6. **Internationalization** — Custom lightweight i18n (no library), 5 languages (FR/EN/ES/DE/JA), auto-detection from `navigator.language`, localStorage persistence
7. **Capacitor (Native Bridge)** — How the web app becomes an Android app, custom plugins (RadioAutoPlugin, CastPlugin, BillingPlugin), registerPlugin pattern
8. **Android Auto** — RadioBrowserService (MediaBrowserServiceCompat + ExoPlayer), SharedPreferences sync from WebView, browse tree (Favorites/Recents/Top/Search), stream URL resolution (redirects, .m3u/.pls parsing, 8s timeout), foreground service with FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK, Unicode escapes for French characters, no-icon items to avoid broken display on car screens, "Unknown Sources" developer setting requirement
9. **Chromecast (Google Cast)** — Dual-path architecture (native CastPlugin.java + web Cast SDK), Cast SDK loaded in index.html with early bridge, permission handling (NEARBY_WIFI_DEVICES for Android 13+), playlist resolution on native side, local audio suspension during casting, App IDs (CC1AD845 test / 65257ADB prod)
10. **Premium & Billing** — Google Play Billing Library v6.1.0 via custom Capacitor plugin, product ID `rs_premium_lifetime`, queryPurchases on mount, localStorage cache fallback, web debug mode with password, premium features: Sleep Timer, TimeBack Machine (5min buffer + recording)
11. **TimeBack Machine (Stream Buffer)** — Fetch API streaming with `ReadableStream` to capture raw audio chunks, timestamped circular buffer (5min / ~6MB cap), blob URL swap for seek-back, recording up to 10min with download
12. **Sleep Timer** — Context-based countdown, configurable durations, auto-pause
13. **Network Security** — `network_security_config.xml` allowing cleartext HTTP (required for many radio streams), no HTTPS forcing on stream URLs
14. **Deployment** — PowerShell script (`radiosphere_v1_2_1b.ps1`) automating Capacitor sync, Gradle version patching, APK build

### Key "Problems & Solutions" Documented Per Section

Each section will include a **"Problems encountered & fixes"** subsection documenting real issues like:
- Mirror rotation when radio-browser.info returns HTML instead of JSON
- Android WebView killing audio in background → silent audio loop workaround
- Android Auto not appearing → "Unknown Sources" setting in Android Auto dev options
- French accented characters showing as squares on car screens → Unicode escapes
- Chromecast not finding devices on Android 13+ → NEARBY_WIFI_DEVICES permission
- Stream URLs with HTTP being blocked → disabled HTTPS forcing, added network_security_config
- Streams stuck buffering → HEAD request resolution, timeout, HTTP/HTTPS fallback toggle
- Cast SDK race condition on load → early bridge in index.html before React mounts

### File

**`about.md`** — Single file, ~200-300 lines of structured Markdown with code snippets where relevant.

