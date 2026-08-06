# Thème Premium — "Obsidian Aurora"

Un thème réservé aux membres premium, activable/désactivable depuis les réglages, annoncé par un splash screen au premier lancement après achat.

## 1. Le thème (proposition)

Pas un simple changement de couleur : c'est une refonte de la matière visuelle de l'app.

**Fond** — dégradé profond obsidienne (noir bleuté vers noir violacé) au lieu du noir plat, avec un halo aurore très diffus en haut d'écran qui réagit légèrement à la lecture en cours.

**Surfaces** — cartes en verre dépoli : fond semi-transparent, flou d'arrière-plan, bordure d'1px en dégradé (bleu → violet) au lieu d'une bordure grise. Rayon des angles augmenté (plus lisse, plus doux).

**Profondeur** — ombres colorées douces sous les éléments actifs au lieu des ombres noires ; la carte en lecture reçoit un liseré lumineux animé discret.

**Typographie** — titres en Poppins avec un léger dégradé de texte sur les en-têtes de section ; hiérarchie renforcée (plus de contraste entre titre et sous-titre).

**Contrôles** — bouton play avec anneau lumineux et dégradé, mini-player en verre flottant détaché du bas d'écran (au lieu de collé), barre de navigation translucide avec indicateur lumineux glissant.

**Mouvement** — transitions plus longues et plus douces (courbes ease-out), apparition en fondu-montée des listes, pression sur les cartes avec effet d'enfoncement subtil.

Le thème standard reste strictement inchangé.

## 2. Splash d'annonce

Un écran d'annonce plein écran, affiché une seule fois, uniquement aux membres premium :
- Aperçu visuel du thème (mini-maquette animée)
- Titre + court texte de présentation
- Deux actions : « Activer le thème » (active immédiatement) et « Plus tard »
- Mémorisé localement pour ne plus réapparaître ; traduit dans les 16 langues

## 3. Toggle dans les réglages

Nouvelle ligne « Thème Premium » dans les réglages, avec interrupteur, **visible uniquement si `isPremium` est vrai**. Le choix est persistant et appliqué instantanément, sans rechargement.

## Détails techniques

- Nouveau `src/contexts/ThemeContext.tsx` : état `premiumTheme` persistant en `localStorage` (`radiosphere_theme`), applique/retire la classe `theme-premium` sur `<html>`. Force le retour au standard si `isPremium` devient faux.
- `src/index.css` : bloc `.theme-premium` redéfinissant les tokens HSL existants (`--background`, `--card`, `--border`, `--radius`, etc.) + nouveaux tokens (`--gradient-aurora`, `--glass-bg`, `--glass-border`, `--shadow-premium`, `--ease-smooth`) et keyframes associées. Aucune couleur en dur dans les composants.
- `tailwind.config.ts` : exposition des nouveaux tokens (couleurs, ombres, animations).
- Composants adaptés via classes utilitaires basées sur tokens (`MiniPlayer`, `BottomNav`, `StationCard`, `FullScreenPlayer`, en-têtes de pages) — mise en forme uniquement, pas de logique modifiée.
- Nouveau `src/components/PremiumThemeSplash.tsx` sur le modèle de `PremiumNewsModal` (clé `radiosphere_premium_theme_splash_seen`), monté dans `src/pages/Index.tsx`.
- `src/pages/SettingsPage.tsx` : ligne toggle conditionnée par `isPremium`.
- `src/i18n/translations.ts` : clés `premiumTheme.*` pour les 16 langues.
- Provider `ThemeProvider` monté sous `PremiumProvider` dans `src/pages/Index.tsx`.
- Aucune bump de version (à confirmer séparément).
