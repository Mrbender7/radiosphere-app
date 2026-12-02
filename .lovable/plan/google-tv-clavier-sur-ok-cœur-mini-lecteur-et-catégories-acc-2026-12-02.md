# Google TV : clavier sur OK, cœur, mini-lecteur et catégories accessibles à la télécommande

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

## 4. Catégories de l'accueil

Constat vérifié dans le code : les catégories (« Explorer par genre ») sont bien présentes en bas de l'accueil, mais la télécommande les ignore. Ce sont les seules cases de l'accueil qui ne sont pas déclarées comme des boutons, donc la sélection ne peut pas s'y poser ni faire défiler la page jusqu'à elles.

Correction :
- Chaque catégorie devient sélectionnable en mode TV (4 par ligne), avec le contour lumineux habituel.
- OK ouvre la recherche filtrée sur ce genre, comme un appui sur téléphone.
- Flèche bas depuis la dernière rangée de stations : la page descend jusqu'aux catégories.
- Passage en revue des autres zones cliquables de l'app qui auraient le même défaut (cases non déclarées comme boutons), corrigées de la même façon.

## 5. Version 1.7.2 (VersionCode 35)

- Nouveau script `radiosphere_v1_7_2.ps1` ; le script 1.7.1 reste intact.
- Fichiers de version, fenêtre de mise à jour, historique des versions.
- Notes Play Store dans les 17 locales, avec balises prêtes à coller.

## 6. Vérifications

- Aperçu en mode TV simulé : parcours station → cœur → (trois points) → mini-lecteur → retour, en recherche et en favoris ; haut / bas depuis le cœur ; OK sur le cœur.
- Aperçu en mode TV simulé : descente jusqu'aux catégories de l'accueil, sélection et ouverture d'un genre.
- Aperçu téléphone : aucun changement visuel ni de comportement.
- À tester sur votre téléviseur (impossible ici) : ouverture réelle du clavier sur OK.

## Détails techniques

- `android-auto/RadioAutoPlugin.java` : nouvelle méthode `showKeyboard` (`InputMethodManager.showSoftInput` sur la WebView, après `requestFocus`) ; déjà copié et enregistré par le script, pas de nouvelle entrée de manifest.
- `src/hooks/useTvNavigation.ts` : sur OK dans un champ, restaurer `inputmode`, refocus, puis appel natif `showKeyboard` ; repli actuel conservé hors Android.
- `src/lib/tvFocus.ts` : règle pure pour les contrôles imbriqués (droite = entrer dans la carte, gauche = revenir, haut / bas calculés depuis la carte parente) et pour le saut vers la barre épinglée quand rien ne se trouve à droite dans la page ; mémorisation de l'élément d'origine pour le retour depuis `[data-tv-miniplayer]`.
- `tvFocusables` : les contrôles imbriqués ne sont plus exclus, mais ne sont candidats que depuis leur carte.
- `src/pages/HomePage.tsx` : `GenreCard` est un `div` avec `onClick`, absent du sélecteur `FOCUSABLE` ; lui donner `role="button"` et `tabIndex={0}` en mode TV uniquement (`useTvMode`), l'activation par OK étant déjà gérée pour `role="button"`. Même traitement pour les autres `div`/`span` cliquables trouvés à l'audit.
- `src/index.css` : contour de sélection pour le cœur sous `html.tv`.
- Tests : nouveaux cas dans `src/test/tvFocus.test.ts` (carte → cœur → mini-lecteur → retour, haut / bas depuis le cœur) ; `src/test/releaseVersion.test.ts` mis à jour pour la 1.7.2.
- `AGENTS.md` : mise à jour des règles « un seul arrêt par carte » et « clavier TV ».
