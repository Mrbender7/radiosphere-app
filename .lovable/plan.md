# Clavier Google TV : audit complet et correctif

Uniquement en mode TV. Téléphones et tablettes ne changent pas. Version 1.7.5 (38).

## Ce que l'audit a trouvé

La chaîne actuelle (1.7.3/1.7.4) comporte trois maillons, et chacun peut casser sans rien afficher :

```text
OK sur la télécommande
   │  1. la page doit reconnaître OK sur la zone de texte (touche "Enter" uniquement)
   ▼
demande de la fenêtre de saisie Android
   │  2. toute erreur est avalée sans message
   ▼
fenêtre de saisie avec sa zone de texte
   │  3. clavier demandé trop tôt, avant que la fenêtre ait pris la main
   ▼
clavier du téléviseur
```

1. Reconnaissance de OK : seul `event.key === "Enter"` déclenche la saisie. Sur une zone de texte sélectionnée, la WebView Android peut transmettre la touche centrale de la télécommande sous une autre forme (code 23, "Unidentified", ou rien du tout). C'est le seul point commun entre l'échec de la 1.7.2 (clavier de la WebView) et celui de la 1.7.3 (fenêtre Android). Confirmé par le test sur le Peaq PGS4000 : aucune fenêtre ne s'ouvre, donc la panne se situe avant la fenêtre (maillon 1, ou 2 si la demande échoue).
2. Erreurs invisibles : si la demande de fenêtre échoue, l'erreur est ignorée (`.catch(() => {})`), d'où un écran qui ne réagit pas sans explication.
3. Clavier demandé trop tôt : la fenêtre appelle `showSoftInput(SHOW_IMPLICIT)` juste après son ouverture. La documentation Android ("Show the soft keyboard reliably") indique que cet appel est ignoré si la fenêtre n'a pas encore le focus, et recommande `WindowInsetsController.show(ime())`, ou d'attendre le focus de la fenêtre puis `showSoftInput(view, 0)`.

Rien de nouveau côté Google TV n'impose une autre méthode : la saisie standard reste une vraie zone de texte Android avec le clavier système.

## Correctif

1. OK reconnu de deux façons, indépendantes :
   - dans la page : touche "Enter", "Select", code 13 ou 23 ;
   - côté Android, en amont de la WebView : l'application signale chaque appui sur la touche centrale à la page. Si une zone de texte est sélectionnée, la fenêtre de saisie s'ouvre. Une seule ouverture par appui (anti-doublon).
2. Fenêtre de saisie fiabilisée :
   - la zone de texte de la page est désélectionnée avant l'ouverture, pour laisser le clavier à la fenêtre ;
   - le clavier est demandé une fois la fenêtre au premier plan, avec la méthode recommandée par Google, et une seconde tentative peu après ;
   - si le clavier ne monte quand même pas, OK sur la zone de la fenêtre l'ouvre (comportement standard Android TV).
3. Plus d'échec silencieux : en mode TV, si la fenêtre ne peut pas s'ouvrir, un court message traduit s'affiche avec un code de cause, pour savoir quel maillon a lâché au prochain test.
4. Comportement inchangé : Retour/Annuler ne modifie rien, Valider recopie le texte dans le champ, et la sélection revient sur le champ.

## Vérifications

- Tests automatiques : reconnaissance de OK (Enter, Select, 13, 23, autres touches refusées) et anti-doublon (un appui ouvre une seule fenêtre).
- Aperçu en mode TV simulé : OK ouvre la saisie dans la recherche, les favoris et les réglages ; annulation sans effet.
- Aperçu téléphone : aucune différence.
- À tester sur le Peaq PGS4000 : recherche, filtre de genres, champs des favoris. Si un message de code apparaît, me le transmettre.

## Détails techniques

- `src/lib/tvTextEntry.ts` : nouvelles règles pures `isRemoteOk(event-like)` et `acceptNativeOk(lastOpenAt, now)`, testées dans `src/test/tvTextEntry.test.ts`.
- `src/hooks/useTvNavigation.ts` : `isRemoteOk` remplace `event.key === "Enter"` ; écoute de l'événement natif `tvOk` (`RadioAutoPlugin.addListener`) qui ouvre `openTextEntry` si `document.activeElement` est un champ texte ; `el.blur()` avant `promptText` ; `.catch` affiche un toast traduit (16 langues) avec le code d'erreur.
- `android-auto/RadioAutoPlugin.java` : méthode statique `onRemoteOk()` qui émet `tvOk` ; dans `promptText`, `dialog.setOnShowListener` → `input.requestFocus()` puis, API 30+, `window.getInsetsController().show(WindowInsets.Type.ime())`, sinon `showSoftInput(input, 0)` après `onWindowFocusChanged`, avec une relance `postDelayed` ~250 ms ; aucune dépendance ajoutée.
- MainActivity (patch dans le script PS1, bloc existant `OnCreatePatch`) : `dispatchKeyEvent` qui, pour `KEYCODE_DPAD_CENTER`/`ENTER`/`NUMPAD_ENTER` en `ACTION_UP` sur TV, appelle `RadioAutoPlugin.onRemoteOk()` puis `super.dispatchKeyEvent` (la touche n'est jamais consommée, la navigation reste intacte). Le script vérifie la présence du patch et l'affiche en [OK]/[ERREUR].
- `src/plugins/RadioAutoPlugin.ts` : typage de l'événement `tvOk`.
- Version 1.7.5 (VersionCode 38) : nouveau script `radiosphere_v1_7_5.ps1` (la 1.7.4 reste intacte), `version.json`, `UpdateModal.tsx`, `VERSIONS.md`, `src/test/releaseVersion.test.ts`, notes Play Store 17 locales ; script précédent conservé.
- `AGENTS.md` : la règle clavier TV mentionne le double signal OK (page + relais natif) et l'interdiction des échecs silencieux.
