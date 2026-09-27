# Plan : Détection de langue au premier lancement

## Constat (vérifié dans le code)

Le message Google Play « Le texte de votre appli n'est pas traduit automatiquement » concerne la **fiche Play Store** (Google ne traduit pas automatiquement les descriptions du store). Ce n'est pas un bug de l'app.

Côté app, la détection existe déjà et est correcte :
- `src/contexts/LanguageContext.tsx` → `detectInitialLanguage()` : langue stockée → `navigator.language` → repli **anglais** si non supportée (16 langues).
- `src/pages/WelcomePage.tsx` → même logique au premier lancement.

## Améliorations proposées

1. **Factoriser la détection** : extraire `detectInitialLanguage()` dans un utilitaire partagé (`src/i18n/detectLanguage.ts`) utilisé par `LanguageContext` et `WelcomePage` — aujourd'hui le code est dupliqué et pourrait diverger.
2. **Robustesse** : gérer les variantes régionales (`fr-CA`, `pt-PT` → `pt-BR`, `zh-HK` → `zh-TW`, etc.) de façon centralisée.
3. **Test unitaire** : ajouter un test Vitest vérifiant que toute langue non supportée retombe sur `en`.

## Hors scope

- Fiche Play Store : la traduction des descriptions reste manuelle (rappel déjà en mémoire pour uk/sv/tr/pl).

## Détails techniques

- Nouveau fichier : `src/i18n/detectLanguage.ts` (fonction pure, testable).
- Modifiés : `LanguageContext.tsx`, `WelcomePage.tsx` (import de l'utilitaire, suppression du code dupliqué).
- Nouveau test : `src/test/detectLanguage.test.ts`.
- Aucun changement de comportement visible pour l'utilisateur.
