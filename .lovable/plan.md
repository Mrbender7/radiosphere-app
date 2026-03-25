

## Plan: Remove Tester Reward System + Add radiosphere.be Link

### Context
The closed beta is over. We need to remove all tester-specific UI (auto-popup modal on first launch + "MESSAGE AUX TESTEURS" button in settings) and add a link to the website radiosphere.be on the welcome page and settings page.

### Changes

**1. Remove TesterThankYouModal auto-popup from Index.tsx**
- Remove import of `TesterThankYouModal`
- Remove `TESTER_MODAL_KEY` constant
- Remove `showTesterModal` state
- Remove the `<TesterThankYouModal>` JSX block (lines 109-119)

**2. Remove tester button + modal from SettingsPage.tsx**
- Remove `TesterThankYouModal` import
- Remove `Gift` from lucide imports
- Remove `showTesterModal` state (line 126)
- Remove the "Tester message button" block (lines 507-518)
- Remove `<TesterThankYouModal>` at bottom (lines 724-725)

**3. Add radiosphere.be website link**
- **SettingsPage.tsx**: Add a link `https://radiosphere.be` with an `ExternalLink` icon, placed next to the privacy policy link (around line 581)
- **WelcomePage.tsx**: Add a similar link below the privacy policy link (around line 108)
- **translations.ts**: Add a key like `"common.website"` → "Visit our website" in all 5 languages

**4. Clean up translations**
- Remove all `tester.*` keys from all 5 languages in `translations.ts` (modalTitle, modalMessage, sendEmail, close, menuButton)

**5. TesterThankYouModal component**
- Delete `src/components/TesterThankYouModal.tsx` entirely (dead code)

**6. PS1 verification**
- The active PS1 (`radiosphere_v1_2_1b.ps1`) has no tester references — no changes needed

### Files to modify

| File | Change |
|------|--------|
| `src/pages/Index.tsx` | Remove tester modal auto-popup |
| `src/pages/SettingsPage.tsx` | Remove tester button/modal, add radiosphere.be link |
| `src/pages/WelcomePage.tsx` | Add radiosphere.be link |
| `src/i18n/translations.ts` | Remove `tester.*` keys, add `common.website` |
| `src/components/TesterThankYouModal.tsx` | Delete file |

### Layout impact
The removed tester button was inside the Premium `CollapsibleSection`. Without it, the section simply ends after "Restore Purchases" — no empty space or visual gap. Clean and natural.

### Premium page
The `PremiumPage.tsx` and premium purchase flow are completely unrelated to the tester system and remain untouched.

