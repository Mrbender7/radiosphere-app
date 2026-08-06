# Cartes "Explorer par genre" : gloss réservé au thème Premium

## Objectif
- **Thème standard** : aucune modification. Les cartes gardent leurs dégradés de couleurs actuels (état de la capture d'écran de référence).
- **Thème Premium** : les mêmes cartes colorées reçoivent en plus un effet gloss brillant, sans nuire à la lisibilité du texte.

## Ce qui change
1. `GenreCard` lit le thème actif depuis le contexte de thème.
2. Les couleurs de genre (`GENRE_COLORS` + dégradé) restent appliquées dans les deux thèmes.
3. En Premium uniquement, on superpose :
   - un reflet diagonal blanc translucide (dégradé du haut-gauche vers le milieu, opacité faible),
   - une fine ligne de lumière en haut de la carte,
   - une brillance légèrement renforcée au survol/appui.
4. Le libellé du genre garde son ombre portée renforcée pour rester parfaitement lisible par-dessus le gloss.

## Détails techniques
- Fichier concerné : `src/pages/HomePage.tsx` (composant `GenreCard`).
- Le gloss est appliqué via des pseudo-éléments (`before:` / `after:`) conditionnés par un booléen `isPremiumTheme`, et non par une classe CSS globale, pour éviter d'affecter le thème standard.
- Aucun changement dans `src/index.css`, dans le contexte de thème, ni dans la logique Premium existante.
