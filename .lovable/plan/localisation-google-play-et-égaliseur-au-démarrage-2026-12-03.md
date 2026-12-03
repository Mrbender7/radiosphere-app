# Localisation (Google Play) et égaliseur au démarrage

## Ce que vous obtiendrez

1. **Plus aucune demande de localisation précise.** L'app ne déclare plus cette autorisation ; le courrier de Google ne nous concernera plus dès que cette version sera publiée, sans formulaire à remplir.
2. **Chromecast continue de chercher les appareils** : avec l'autorisation « Appareils à proximité » sur Android 13 et plus, et avec la localisation approximative uniquement sur Android 12 et moins.
3. **L'égaliseur est toujours éteint à l'ouverture de l'app**, sur téléphone comme sur Google TV. Plus aucun message d'erreur ne peut donc apparaître au lancement.
4. **Vos réglages de bandes sont conservés** : il suffit de rallumer l'interrupteur pour les retrouver.
5. Nouvelle version **1.7.6 (39)**, puisque la 1.7.5 est déjà envoyée sur Google Play, avec ses notes de version dans les 17 langues.

## Égaliseur : réponse à votre question

Oui, c'est faisable et c'est le plus sûr. Aujourd'hui, si l'égaliseur était allumé à la fermeture, l'app le relance dès qu'une station démarre ; si cette station refuse le traitement du son, le message s'affiche alors que vous n'avez rien demandé.

Le seul inconvénient : il faudra le rallumer à chaque ouverture de l'app. En cours d'utilisation, rien ne change : une fois allumé, il suit les changements de station, et un message n'apparaît que si la station en cours le refuse.

## Étapes

1. Égaliseur : ignorer l'état « allumé » enregistré au lancement, garder les réglages de bandes.
2. Chromecast : retirer la localisation précise de la liste des autorisations et de la vérification avant recherche.
3. Nouveau script 1.7.6 (39), copié du précédent, avec les autorisations corrigées ; numéro affiché dans l'app et notes de version mis à jour.
4. Tests automatiques, puis vérification de l'égaliseur dans l'aperçu (allumé, rechargement, il doit être éteint sans message).

## À vérifier de votre côté après le build

- Chromecast sur un téléphone Android 13 ou plus : les appareils doivent toujours apparaître. Je ne peux pas le tester ici ; l'ancienne version exigeait aussi la localisation précise sur ces téléphones, c'est donc le point à surveiller.
- Dans Play Console, l'AAB ne doit plus lister la localisation précise.

## Détails techniques

- `src/lib/equalizerActivation.ts` : nouvelle règle pure `startupSettings(stored)` qui renvoie toujours `enabled: false` et les gains enregistrés ; `readStored` dans `EqualizerContext.tsx` l'utilise. `equalizerStep` reste tel quel pour la session en cours. Test ajouté dans `src/test/equalizerActivation.test.ts`.
- `android-auto/CastPlugin.java` : alias `network` réduit à `ACCESS_COARSE_LOCATION` + `NEARBY_WIFI_DEVICES` ; `hasDiscoveryPermissions` = `NEARBY_WIFI_DEVICES` seul sur API 33+, `ACCESS_COARSE_LOCATION` seul en dessous.
- Nouveau `radiosphere_v1_7_6.ps1` (VersionName 1.7.6, VersionCode 39) copié de `radiosphere_v1_7_5.ps1`, qui reste intact ; `version.json` et `UpdateModal` alignés. Dans ce script : `ACCESS_FINE_LOCATION` retirée de `$PermsList` ; `ACCESS_COARSE_LOCATION` injectée avec `android:maxSdkVersion="32"` ; ajout de `<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" tools:node="remove" />` (avec `xmlns:tools`) pour qu'aucune bibliothèque ne la réintroduise. Les `uses-feature` de localisation restent `required="false"`.
- `android-auto/AndroidManifest-snippet.xml` et `README-SETUP.md` alignés.
- `src/test/releaseVersion.test.ts` : lit le nouveau script et attend 1.7.6 (39) ; le script ne doit plus contenir `"android.permission.ACCESS_FINE_LOCATION"` dans ses autorisations.
- `AGENTS.md` : règle égaliseur remplacée (toujours éteint au lancement) et nouvelle règle « jamais `ACCESS_FINE_LOCATION` ». Mémoire Chromecast mise à jour. `about.md` et `VERSIONS.md` complétés.
