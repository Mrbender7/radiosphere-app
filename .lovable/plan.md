# Google TV : clavier sur OK, cœur et mini-lecteur accessibles à la télécommande

Tout ce qui suit ne concerne que le mode TV. Le téléphone reste strictement inchangé.

## 1. Le clavier s'ouvre vraiment quand on appuie sur OK

Constat : la fermeture automatique fonctionne, mais sur le téléviseur l'appui sur OK ne fait pas apparaître le clavier. La partie « web » fait bien son travail dans l'aperçu ; la cause la plus probable est que le téléviseur n'ouvre pas le clavier sans un vrai toucher d'écran. Elle ne peut être confirmée que sur l'appareil.

Correction :
- Sur OK dans une zone de texte, l'app demande directement au système Android d'afficher le clavier (demande native), au lieu de compter sur le navigateur intégré.
- Le clavier se referme en quittant la zone (comportement actuel conservé).
- La touche Retour ferme d'abord le clavier, puis reprend son rôle habituel.
- S'applique à toutes les zones de texte : recherche de stations, recherche de pays, champs des fenêtres (collections, édition de favori, etc.).

## 2. Atteindre le cœur depuis une station

Aujourd'hui le cœur est volontairement sauté (un seul arrêt par station). Nouvelle règle :
- Flèche droite sur une station de liste (résultats de recherche, favoris) : la sélection passe sur son cœur, puis sur les trois points dans les favoris.
- Flèche gauche : retour sur la station.
- Flèches haut / bas depuis le cœur ou les trois points : on passe à la station du dessus / dessous, comme si on était sur la station.
- OK sur le cœur : ajoute ou retire des favoris, sans lancer la lecture.
- Le cœur sélectionné reçoit le même contour lumineux que les autres éléments.
- Vignettes carrées de l'accueil : inchangées (droite = vignette suivante), pour garder un défilement rapide des rangées.

## 3. Aller directement au mini-lecteur

- Flèche droite quand il n'y a plus rien à droite sur la ligne (après le cœur en recherche, après les trois points en favoris) : la sélection saute sur le mini-lecteur, s'il est affiché.
- Depuis le mini-lecteur, flèche haut ou gauche : retour exactement sur l'élément d'où l'on venait (pas en bas de liste).
- OK sur le mini-lecteur : ouvre le lecteur plein écran (inchangé).
- La descente jusqu'en bas de liste vers le mini-lecteur reste possible, comme aujourd'hui.

## 4. Version et script

- Version selon votre réponse à la question posée (rester en 1.7.1 / 34 ou passer en 1.7.2 / 35).
- En cas de passage en 1.7.2 : nouveau script, fichiers de version, historique, notes Play Store (17 locales). Le script 1.7.1 reste intact.

## 5. Vérifications

- Aperçu en mode TV simulé : parcours station → cœur → (trois points) → mini-lecteur → retour, en recherche et en favoris ; haut / bas depuis le cœur ; OK sur le cœur.
- Aperçu téléphone : aucun changement visuel ni de comportement.
- À tester sur votre téléviseur (impossible ici) : ouverture réelle du clavier sur OK.

## Détails techniques

- `android-auto/RadioAutoPlugin.java` : nouvelle méthode `showKeyboard` (`InputMethodManager.showSoftInput` sur la WebView, après `requestFocus`) ; déjà copié et enregistré par le script, pas de nouvelle entrée de manifest.
- `src/hooks/useTvNavigation.ts` : sur OK dans un champ, restaurer `inputmode`, refocus, puis appel natif `showKeyboard` ; repli actuel conservé hors Android.
- `src/lib/tvFocus.ts` : règle pure pour les contrôles imbriqués (droite = entrer dans la carte, gauche = revenir, haut / bas calculés depuis la carte parente) et pour le saut vers la barre épinglée quand rien ne se trouve à droite dans la page ; mémorisation de l'élément d'origine pour le retour depuis `[data-tv-miniplayer]`.
- `tvFocusables` : les contrôles imbriqués ne sont plus exclus, mais ne sont candidats que depuis leur carte.
- `src/index.css` : contour de sélection pour le cœur sous `html.tv`.
- Tests : nouveaux cas dans `src/test/tvFocus.test.ts` (carte → cœur → mini-lecteur → retour, haut / bas depuis le cœur) ; `src/test/releaseVersion.test.ts` si la version change.
- `AGENTS.md` : mise à jour des règles « un seul arrêt par carte » et « clavier TV ».
