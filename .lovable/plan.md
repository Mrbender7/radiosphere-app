# Google TV : finitions après le premier test sur téléviseur

Tout ce qui suit ne s'applique qu'au mode TV. Sur téléphone, Windows et Linux, rien ne change.

## 1. Le clavier ne s'ouvre plus tout seul

- Quand la sélection arrive sur une zone de texte (recherche de stations, recherche dans les listes de pays, de langues et de genres, etc.), la zone est simplement mise en surbrillance, clavier fermé.
- Un appui sur OK ouvre le clavier. Une fois la saisie validée ou la zone quittée, la zone redevient « fermée » pour le passage suivant.
- Tant que le clavier est fermé, les flèches gauche et droite déplacent la sélection normalement, même si la zone contient déjà du texte.
- La règle est générale : toute nouvelle zone de texte en héritera sans réglage particulier.

## 2. Mini-lecteur simplifié

- Les boutons lecture/pause, favori et égaliseur disparaissent du mini-lecteur.
- Il garde le logo, l'animation, le nom de la station et le titre en cours, et reste sélectionnable : OK ouvre le lecteur plein écran, où toutes les commandes sont disponibles.

## 3. Surbrillance toujours entière à l'écran

- Mini-lecteur : le cadre de sélection est dessiné vers l'intérieur de la barre, comme pour le menu latéral, donc plus rien ne sort par le bas ou le côté de l'écran.
- Listes (résultats de recherche, favoris, accueil, réglages) : quand la sélection descend, la page défile un peu plus loin pour laisser une marge autour de l'élément sélectionné. Le cadre du dernier résultat ne passe plus sous le mini-lecteur ni sous le haut de l'écran.

## 4. « Afficher plus de résultats » accessible avec le mini-lecteur

Cause constatée dans le code : en descendant depuis le dernier résultat, la télécommande choisit l'élément le plus proche à l'écran, et le mini-lecteur, collé au bas de la liste, gagne toujours face au bouton situé plus bas dans la page.

- Nouvelle règle : la sélection parcourt d'abord tout le contenu de la page (en la faisant défiler), et ne passe au mini-lecteur que lorsqu'il n'y a plus rien en dessous.
- Le bouton « Plus de stations » s'affiche alors au-dessus du mini-lecteur, puis un appui supplémentaire vers le bas mène au mini-lecteur.
- Même correction pour les favoris, l'accueil et les réglages, qui partagent ce comportement.

## 5. Économiseur d'écran du téléviseur (protection OLED)

Cause constatée dans le code : pendant la lecture, l'app demande à l'appareil de garder l'écran allumé. C'est voulu sur téléphone, mais sur un téléviseur cela empêche l'économiseur d'écran de Google TV de démarrer, et l'image fixe reste affichée.

- Sur TV, l'app ne bloque plus la mise en veille de l'écran : après le délai réglé dans le téléviseur, son économiseur d'écran démarre, et la radio continue de jouer.
- À vérifier sur votre téléviseur : que le son continue bien quand l'économiseur est actif, et qu'un appui sur la télécommande ramène l'app. Si le son se coupait sur votre modèle, on reviendrait au comportement actuel et on ajouterait à la place un assombrissement de l'écran dans l'app.

## 6. Version et script

- Version : selon votre réponse à la question posée (le VersionCode 33 étant déjà envoyé sur Google Play, un nouvel envoi demande au minimum le code 34).
- Nouveau script de build correspondant, notes de version courtes pour le test interne, historique des versions mis à jour.

## 7. Vérifications

- Dans l'aperçu en mode TV simulé : clavier, mini-lecteur sans boutons, cadre de sélection entier, parcours jusqu'au bouton « Plus de stations » avec plus de 50 résultats et une radio en lecture.
- Dans l'aperçu en mode téléphone : mini-lecteur et recherche inchangés.
- Non vérifiable ici, à tester sur le téléviseur : ouverture réelle du clavier Google TV sur OK, démarrage de l'économiseur d'écran.

## Détails techniques

- `src/hooks/useTvNavigation.ts` : à la prise de focus d'un champ texte, `inputmode="none"` (valeur d'origine mémorisée) ; sur Enter, restauration puis blur/focus pour faire apparaître l'IME ; ré-armement au blur. `keepsArrow` ne retient les flèches horizontales que lorsque le champ est en édition.
- `src/lib/tvFocus.ts` : nouvelle règle pure qui privilégie les candidats partageant la zone défilante de l'élément courant, avec repli sur les autres (mini-lecteur, menu latéral) seulement si aucun ne se trouve dans la direction ; test ajouté dans `src/test/`.
- `src/index.css` (`html.tv`) : `scroll-margin` sur les éléments sélectionnables, contour interne (`outline-offset` négatif, sans halo externe) pour le mini-lecteur.
- `src/components/MiniPlayer.tsx` : boutons masqués via la variante `tv:` / `useTvMode`.
- `src/contexts/PlayerContext.tsx` : `requestWakeLock` sans effet quand `isTv()`.
- `AGENTS.md` : règles « champ texte TV = clavier sur OK » et « pas de wake lock écran sur TV ».
