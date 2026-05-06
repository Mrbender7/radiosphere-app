# Add 3 new languages: Hindi, Russian, Portuguese (pt-BR)

## Goal
Add full UI translations for **Hindi (hi)**, **Russian (ru)**, and **Brazilian Portuguese (pt-BR)** to RadioSphere.be — the 3 highest converting locales on the Play Store.

## Files to modify

### 1. `src/i18n/translations.ts` (core)
- Extend the `Language` union type:
  ```ts
  export type Language = "fr" | "en" | "es" | "de" | "ja" | "nl" | "zh-CN" | "zh-TW" | "ar" | "hi" | "ru" | "pt-BR";
  ```
- Add 3 entries to `LANGUAGE_OPTIONS` with proper flags:
  - `{ value: "hi", flag: "🇮🇳", label: "हिन्दी" }`
  - `{ value: "ru", flag: "🇷🇺", label: "Русский" }`
  - `{ value: "pt-BR", flag: "🇧🇷", label: "Português (BR)" }`
- Add 3 full translation blocks (`hi: {...}`, `ru: {...}`, `pt-BR: {...}`) covering **all ~280 keys** present in the existing `en` block, fully translated (no English fallback strings left in).
- These languages are **LTR**, so no change to `RTL_LANGUAGES`.

### 2. `src/contexts/LanguageContext.tsx`
- Extend `detectInitialLanguage()` localStorage validation to accept the 3 new codes.
- Add browser-language detection branches:
  - `nav.startsWith("hi")` → `"hi"`
  - `nav.startsWith("ru")` → `"ru"`
  - `nav === "pt-br"` or `nav.startsWith("pt")` → `"pt-BR"` (we only ship pt-BR, so all Portuguese variants map to it)

### 3. `src/pages/WelcomePage.tsx`
- Mirror the same detection branches in the local `detectInitialLang()` so first-launch users land on the right language before opening Settings.

### 4. `src/i18n/languageNames.ts`
- Add `hi`, `ru`, `pt-BR` columns to every entry in `LANGUAGE_NAMES` (Arabic, Chinese, Mandarin, English, French, German, Japanese, Portuguese, Spanish) so language chips on the "Nearby Popular" section render in the new UI languages too.

## Out of scope (no changes)
- Native Android resources — the app shell is React; Android Auto strings stay as-is (no user-visible text added there).
- No version bump (per memory rule). Cumulate into the unpublished v1.3.3.
- `radiosphere_v1_3_3.ps1` gets a one-line note appended in the changelog/notes section: *"Added Hindi, Russian and Brazilian Portuguese translations."*

## Quality bar
- Every key from the `en` reference block must exist in `hi`, `ru`, `pt-BR` — no missing keys (would silently fall back to the key string).
- Translations done by a fluent native-style pass, keeping product/brand terms ("RadioSphere.be", "TimeBack Machine", "Premium", "Android Auto", "Chromecast") untranslated.
- Placeholders like `{radioBrowser}`, `{email}`, `{count}` preserved verbatim.

## Confirmation needed
None — proceeding will add ~850 new translated strings across the 3 locales.
