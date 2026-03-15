

## Plan: Remove hardcoded prices from UI

The price is set in Google Play Console and varies by country/taxes. All hardcoded price mentions (9,99 €) need to be removed from the UI and translations.

### Changes

**1. `src/pages/PremiumPage.tsx`** (line 71)
- Change `{t("premium.buyLifetime")} — 9,99 €` → `{t("premium.buyLifetime")}`

**2. `src/pages/SettingsPage.tsx`** (line 462)
- Change `{t("premium.buyLifetime")} — 9,99 €` → `{t("premium.buyLifetime")}`

**3. `src/i18n/translations.ts`** — all 5 languages:
- Remove price from `premium.monthly` (or repurpose to just "One-time purchase" / "Achat unique" etc.)
- Update `premium.priceNote` to something like "The price displayed is set by Google Play and includes applicable taxes for your country."
- Update `premium.buyLifetime` labels to stay clean without price suffix

| Key | FR | EN | ES | DE | JA |
|-----|----|----|----|----|-----|
| `premium.monthly` | "Achat unique" | "One-time purchase" | "Compra única" | "Einmalkauf" | "買い切り" |
| `premium.priceNote` | "Le prix affiché est défini par Google Play et inclut les taxes applicables à votre pays." | "The price shown is set by Google Play and includes applicable taxes for your country." | (equivalent) | (equivalent) | (equivalent) |

**4. `docs/PREMIUM_ROADMAP.md`** — Update price reference from 9,99€ to 3,99€ (base price, taxes vary by country).

