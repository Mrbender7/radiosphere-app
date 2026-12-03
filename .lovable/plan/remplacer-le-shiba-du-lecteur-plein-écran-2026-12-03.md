# Remplacer le shiba du lecteur plein écran

## Résultat attendu
- Remplacer uniquement le shiba du lecteur plein écran par la vidéo fournie.
- Présenter une animation carrée, centrée, dans l’espace actuel : conserver la largeur maximale de **99 px**, sans déplacer le volume ni les commandes.
- Lire la vidéo en boucle, sans son, pendant la lecture d’une radio. En pause ou à l’arrêt, figer la vidéo ; reprendre lorsque la radio repart.
- Conserver la disposition actuelle sur téléphone, tablette et Google TV.

## Préparation de la vidéo
Le fichier fourni mesure **716 × 1280 px** et dure **3,5 secondes** : il est rectangulaire en portrait.

1. Examiner plusieurs images de la vidéo pour choisir un cadrage carré qui conserve le sujet pendant toute la boucle.
2. Recouper réellement la vidéo en carré, sans étirement ni bandes ajoutées ; conserver le WebM et la boucle originale.
3. Produire une image fixe issue du même cadrage pour l’affichage avant le chargement, afin de ne plus montrer l’ancien shiba.
4. Charger la vidéo et son image fixe via le stockage des médias de Lovable.

## Détails techniques
- Adapter le composant d’animation utilisé par `FullScreenPlayer`, sans modifier la logique audio ni les autres lecteurs.
- Garder une boîte carrée de dimensions stables dès le premier affichage, y compris avant le chargement du média.
- Piloter `play()` / `pause()` avec le même état `isPlaying` que le shiba actuel ; ne pas remettre la vidéo à zéro lors d’une simple pause.
- Conserver `muted`, `loop` et `playsInline`, sans commandes vidéo ni nouvelle étape de navigation à la télécommande.
- Ne pas changer les règles de disposition TV ni incrémenter la version ; cumuler ce remplacement dans la version actuelle.

## Vérifications
- Contrôler le cadrage au début, au milieu et à la fin de la boucle.
- Tester lecture → pause → reprise avec une radio dans le lecteur plein écran : la vidéo doit avancer, se figer puis repartir.
- Vérifier l’affichage initial à l’arrêt et la fermeture/réouverture du lecteur.
- Vérifier sur téléphone, tablette et TV simulée que l’animation reste carrée et que le volume, les titres et les commandes ne bougent pas.
- Ajouter et exécuter un test ciblé de synchronisation lecture/pause ; contrôler l’absence d’erreurs dans l’aperçu.
- La lecture réelle sur Android et le Peaq PGS4000 restera à confirmer après le prochain build.
