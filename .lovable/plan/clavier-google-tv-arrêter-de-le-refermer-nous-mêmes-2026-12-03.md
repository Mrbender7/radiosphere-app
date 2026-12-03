# Clavier Google TV : arrêter de le refermer nous-mêmes

## Ce que montre le journal

Le journal est très clair, et il donne une bonne nouvelle : le téléviseur ouvre bien le clavier.

```text
12:31:44.082  OK sur la recherche -> la page ouvre le clavier        (ouverture demandée)
12:31:44.154  l'app redemande le clavier à Android (renfort natif)
12:31:44.171  -> clavier refermé, 17 ms plus tard                      (fermeture)
12:31:44.362  le clavier tente d'écrire dans une zone déjà fermée
```

On voit la même chose aux trois essais (44 s, 55 s et 32:09) : le clavier s'ouvre, puis se referme 10 à 40 ms après que l'app l'a « redemandé » à Android. Ce renfort servait autrefois à pallier une page qui n'ouvrait pas le clavier. Maintenant que la zone de texte reste verrouillée jusqu'à OK, la page ouvre le clavier toute seule, et c'est notre renfort qui le referme.

## Ce qui change (téléviseur uniquement, téléphone inchangé)

1. Quand vous appuyez sur OK dans une zone de texte, elle se déverrouille et le téléviseur ouvre son clavier tout seul. L'app ne fait plus aucune demande en plus à Android.
2. Si vous avez fermé le clavier avec Retour, appuyer de nouveau sur OK resélectionne la zone pour rouvrir le clavier de la même manière, toujours sans demande à Android.
3. Une seconde après OK, l'app vérifie que le clavier est bien affiché. S'il ne l'est pas, un message avec un code apparaît (par exemple « KB_CLOSED ») pour qu'on sache à quelle étape ça bloque.
4. Le journal Android reçoit des lignes courtes « [TV-KB] » à chaque ouverture et fermeture de la zone, avec la raison (OK, validation, sélection partie ailleurs). Si le clavier se ferme encore, le prochain journal dira tout de suite pourquoi.
5. Version inchangée : 1.7.5 (38). Le script et ses notes sont mis à jour.

## Détails techniques

- `src/hooks/useTvNavigation.ts` : `openField` n'appelle plus `askKeyboard` ; l'action `"show"` (événement natif `tvOk` quand le champ est déjà éditable) refait `blur()` + `focus()` sous `refocusing` au lieu d'appeler `RadioAutoPlugin.showKeyboard`. `console.info("[RadioSphere][TV-KB] …")` dans `openField` et `closeField`, avec la raison (`ok-page`, `ok-native`, `enter`, `focusout`).
- Vérification de diagnostic : nouvelle méthode native `RadioAutoPlugin.getKeyboardState()` → `{ visible }` via `getRootWindowInsets().isVisible(WindowInsets.Type.ime())` (API 30+, sinon `visible: null`, sans toast). Appelée environ 1 000 ms après l'ouverture si le champ est encore en saisie. Si `visible === false`, toast avec le code `KB_CLOSED`. Si l'appel échoue, toast avec le code de l'erreur.
- `android-auto/RadioAutoPlugin.java` : `showKeyboard` est retirée (plus aucun appel ; `requestFocus` + `showSoftInput` sur la vue WebView rouvrait la connexion de saisie de Chromium et provoquait le `HIDE_SOFT_INPUT`). `getKeyboardState` est ajoutée. `src/plugins/RadioAutoPlugin.ts` est mis à jour en conséquence.
- `MainActivity.dispatchKeyEvent` (relais OK sur ACTION_UP) : inchangé.
- La règle pure `okAction` dans `src/lib/tvTextEntry.ts` est inchangée et son test reste valable. Une règle `keyboardCheck(visible, stillEditing)` → `"ok" | "KB_CLOSED" | "skip"` y est ajoutée, avec un test dans `src/test/tvTextEntry.test.ts`.
- `radiosphere_v1_7_5.ps1` : les notes d'en-tête sont corrigées (le renfort natif est retiré, la vérification et les lignes [TV-KB] sont ajoutées). La copie de `RadioAutoPlugin.java` existe déjà. Aucun changement de manifest.
- `AGENTS.md` : la règle sur la saisie TV est remplacée (ne jamais redemander le clavier à Android une fois que la WebView l'a ouvert ; pourquoi : le journal montre que cela le referme en moins de 40 ms).
- Vérifications : les tests de `tvTextEntry`, et une simulation en mode TV dans l'aperçu (OK → zone déverrouillée, Entrée → reverrouillée). L'ouverture réelle du clavier ne peut se vérifier que sur l'émulateur ou le Peaq.

## Remarques sur le reste du journal

Les autres erreurs du journal ne sont pas liées au clavier : facturation absente sur l'émulateur, avertissements de Play Store sur une app installée à la main, et un blocage de l'app (« ANR ») à 12:18 pendant une réinstallation. Rien à corriger pour l'instant.
