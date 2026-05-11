Je confirme le vrai problème : ce n’est pas “tout le code” qui foire. Le build échoue uniquement sur 3 fichiers XML d’icônes Android (`ic_launcher.xml`, `ic_launcher_round.xml`, `ic_launcher_background.xml`). L’erreur `<?xml ...?> à la ligne 16` veut dire qu’un XML complet a été concaténé une 2e fois dans le même fichier.

Le coupable le plus probable est la “correction” ajoutée après coup dans `radiosphere_v1_4_0.ps1` : elle réécrit manuellement les icônes adaptatives avant/après `npx cap sync`. La version `1.3.4` ne faisait pas ça et buildait.

Plan de correction :

1. Revenir au flux sain de `radiosphere_v1_3_4.ps1`
   - Supprimer du script `1.4.0` les fonctions et blocs ajoutés pour réécrire `ic_launcher*.xml`.
   - Garder uniquement les changements voulus : `VersionCode = 18`, `VersionName = 1.4.0`, dossier `radiosphere-1.4.0 (version 18)`.

2. Ajouter un garde-fou non destructif
   - Ajouter une vérification après `npx cap sync` qui lit les XML d’icônes.
   - Si un fichier contient plusieurs déclarations `<?xml`, le script stoppe avec un message clair au lieu de laisser Android Studio échouer 300 lignes plus tard.
   - Cette vérification ne réécrit pas les fichiers, pour éviter de recréer le bug.

3. Nettoyer le script de build
   - S’assurer que `radiosphere_v1_4_0.ps1` est quasiment identique au `1.3.4`, sauf version et correctifs In-App Review déjà présents.
   - Ne pas toucher au reste du code applicatif.

4. Vérifier localement la cohérence du script
   - Comparer les scripts pour confirmer que les différences restantes sont limitées.
   - Vérifier que le script contient bien `versionCode 18` / `versionName 1.4.0`.

Après approbation, je fais cette correction ciblée dans `radiosphere_v1_4_0.ps1`.