

## Plan: Layout fixes + Rename to RadioSphere.be + Privacy link update

This is the previously approved plan with one addition.

### Changes

1. **Fix content hidden behind MiniPlayer** — Increase bottom padding in `Index.tsx` (`pb-28`→`pb-36`, `pb-14`→`pb-16`). Add `mb-20` to SettingsPage scroll container so version/easter egg is always visible.

2. **Rename "Radio Sphere" → "RadioSphere.be"** in all UI text across ~15 files (translations, pages, metadata, privacy policy, cast receiver). Internal code names unchanged.

3. **Version string** — Update SettingsPage to show `RadioSphere.be v1.2.3`.

4. **Privacy policy URL** — Update the link in both `SettingsPage.tsx` (line 574) and `WelcomePage.tsx` (line 102) from `https://mrbender7.github.io/privacy-policy-radiosphere/` to `https://radiosphere.be/privacy-policy.html`.

### Files to modify

| File | Changes |
|------|---------|
| `src/pages/Index.tsx` | Increase bottom padding |
| `src/pages/SettingsPage.tsx` | Layout fix, rename, version bump, privacy URL |
| `src/pages/HomePage.tsx` | Rename |
| `src/pages/WelcomePage.tsx` | Rename, privacy URL |
| `src/i18n/translations.ts` | Rename all ~100 occurrences across 5 languages |
| `src/contexts/PlayerContext.tsx` | MediaSession artist |
| `src/hooks/useCast.ts` | Cast metadata artist |
| `index.html` | Title + meta tags |
| `docs/privacy-policy.html` | Rename occurrences |
| `docs/receiver.html` | Rename |
| `public/about.md` | Document changes |

