# Store screenshots (Google Play)

Rebuilds the 24 Play Store visuals from the running app: 6 for phones, 6 for 7-inch tablets,
6 for 10-inch tablets, 6 for Google TV / Android TV. The app is not modified; these scripts
only drive it in a browser and lay the real captures out on the template.

## One command

```
python3 scripts/store-screenshots/build.py en
```

Needs the dev server on `http://localhost:8080`, Python with Playwright + Pillow, and `ffmpeg`.
It takes about four minutes (the TimeBack Machine needs a real 80-second buffer). Results, all under `/tmp/shots`:

- `out/<lang>/<category>/NN-radio-sphere-<category>-<slug>-<W>x<H>.png` — the visuals (RGB, no transparency)
- `zip/radio-sphere-play-store-<version>-<lang>-<category>.zip` — one archive per category
- `final_<lang>_<category>.png` — contact sheets: **look at each of them before sending anything**

After changing only a text or the template: `build.py en --reuse-captures` (a few seconds).
Single steps: `capture.py <phone|tab7|tab10|tv> [lang] [shot,...]` then `render.py [lang] [format ...]`.

| Category | Output | Capture viewport |
|---|---|---|
| phone | 1080 x 1920 | 400 x 800 @3x |
| tablet-7in | 1080 x 1920 | 600 x 960 @2x |
| tablet-10in | 1440 x 2560 | 800 x 1280 @2x |
| android-tv | 1920 x 1080 | 960 x 540 @2x, `?tv=1` |

## Files

- `stations.json` — the demo stations (name, short country, tags, collection, real Radio Browser record, logo source).
- `logos/` — their official logos, 400 px.
- `captions/<lang>.json` — everything that changes with the language: slide texts, app language, featured station, song shown.
- `forbidden.txt` — words that stop the build if they show up in the demo data or on a captured screen.
- `demo.py` — browser storage, fake Radio Browser answers (only the demo stations exist), silent local "radio stream".
- `capture.py` — the screens to capture; `render.py` + `style.css` — the template; `build.py` — everything at once.

## Content rules (Google Play)

- Only public, general-interest or independent radios, with **their official logo**. No character, mascot of a third party,
  face, presenter, celebrity or album cover. Nothing from Disney, Dpark or anime stations.
- Station names without bitrate or codec (`(128k)`, `MP3`…); short country names (`USA`, `UK`, `Belgium`…).
- The featured station has a short name (`KEXP` in English, `FIP` planned for French) and a short, sober song line.
- Collections shown in Favorites: Chill, Eclectic, Jazz, News (+ All, Android Auto).

## Adding a language

1. Copy `captions/en.json` to `captions/<lang>.json`; set `locale`, `appLanguage` (a language of `src/i18n/translations.ts`),
   translate `slides`, pick `featuredStation` / `alarmStation` (slugs of `stations.json`), set `"rtl": true` for Arabic.
2. `python3 scripts/store-screenshots/build.py <lang>` — the button labels are read from the app's own translations.
3. The build stops if a title is too long for its place; shorten the text rather than the font.

## Changing the screens

The slide order lives in `render.py` (`PORTRAIT`, `TV`), the way to reach each screen in `capture.py`.
After a redesign of the app, run the build: a renamed button stops the capture with the list of what is on screen.
