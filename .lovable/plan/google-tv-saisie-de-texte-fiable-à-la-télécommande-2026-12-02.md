# Google TV : saisie de texte fiable à la télécommande

## Constat de l'audit

- Depuis la 1.7.1, chaque zone de texte est verrouillée en mode « sans clavier » dès qu'elle est sélectionnée, pour que le clavier ne s'ouvre plus tout seul. Ce verrou fonctionne.
- Sur OK, l'app lève le verrou, puis demande à Android d'afficher le clavier pour la page web entière (`RadioAutoPlugin.showKeyboard` → `showSoftInput` sur la WebView).
- Cette demande est faite 60 ms après la levée du verrou, sans s'assurer que le moteur web a rétabli sa liaison de saisie avec Android, et le résultat de la demande n'est jamais lu : en cas de refus, rien ne se passe et rien n'est signalé. C'est exactement ce qui est observé sur le Peaq PGS4000, dans tous les champs.
- Ce point ne peut pas être reproduit dans l'aperçu (pas de clavier Android) : la cause exacte du refus sur ce téléviseur reste non confirmée. Le correctif ne doit donc plus dépendre du clavier de la page web.

## Solution retenue

Sur Google TV uniquement, OK sur une zone de texte ouvre une petite fenêtre de saisie Android (une vraie zone de texte Android, avec le clavier du téléviseur), comme dans la plupart des apps TV.

- La fenêtre reprend le texte déjà présent et l'intitulé du champ.
- Valider (touche du clavier ou bouton OK) recopie le texte dans le champ de l'app ; la recherche ou le filtre se met à jour aussitôt.
- Retour ou Annuler ferme la fenêtre sans rien changer.
- Parcourir les champs avec les flèches n'ouvre toujours rien.
- Champs concernés : recherche, filtres genre et pays, code des réglages, nom d'un favori, et tout champ futur (règle générique).
- Téléphones, tablettes, Windows et Linux : aucun changement.

## Étapes

1. Android : ajouter `promptText` à `RadioAutoPlugin` (fenêtre sombre avec zone de texte, clavier forcé visible, validation par la touche du clavier, renvoi du texte ou de l'annulation). Retirer `showKeyboard`, devenu inutile.
2. Navigation TV : sur OK, appeler `promptText`, écrire le résultat dans le champ de façon que l'app le prenne en compte, puis rendre la sélection au champ. Les champs gardent le clavier web fermé en permanence sur TV.
3. Isoler la règle « comment le texte saisi est appliqué au champ » dans une fonction pure avec son test.
4. Vérifier dans l'aperçu en mode TV simulé (fenêtre remplacée par une réponse factice) : recherche, filtres, nom de favori ; vérifier que le téléphone est inchangé.
5. Mettre à jour le script de build, `about.md`, `VERSIONS.md`, la règle clavier dans `AGENTS.md` et les notes Play Store dans les 17 locales.
6. Passer en 1.7.3 (VersionCode 36) : nouveau script `radiosphere_v1_7_3.ps1` (le 1.7.2 reste intact), `public/version.json`, `UpdateModal.tsx`, `WelcomePage.tsx`, `VERSIONS.md` et `src/test/releaseVersion.test.ts`.

## Détails techniques

- `promptText({ value, hint, password })` → `{ value, cancelled }` ; `AlertDialog` + `EditText`, `SOFT_INPUT_STATE_ALWAYS_VISIBLE`, `imeOptions=actionDone`, `showSoftInput` sur l'`EditText` après prise de focus ; boutons `android.R.string.ok` / `cancel`.
- Côté web : setter natif de `HTMLInputElement.prototype.value` + événement `input` pour les champs contrôlés React.
- `useTvNavigation.ts` : suppression de `editingField`, `askNativeKeyboard`, `restoreKeyboardFor` ; `inputmode="none"` conservé.
- Aucun nouveau fichier natif : pas de nouvelle étape de copie ni d'entrée de manifeste.

## Limites

- La fenêtre Android ne peut être validée que sur le téléviseur après le build.
- Les résultats ne se filtrent plus lettre par lettre pendant la frappe sur TV, mais à la validation.
