# Version 1.7.9 (42) : passerelle Podcast Sphere et position conservée dans les favoris

## 1. « Un replay / podcast existe pour cette station »

### Dans « Modifier le favori »
- À l'ouverture de la carte (trois petits points), une recherche discrète démarre en arrière-plan pour la station.
- Si un podcast ou replay sérieux est trouvé, un encart apparaît sous « Synchroniser avec Android Auto » : visuel du podcast, son titre, la mention « Un replay / podcast existe pour cette station » et un bouton « Écouter sur Podcast Sphere ».
- Si rien n'est trouvé, rien ne s'affiche : la carte reste identique à aujourd'hui, sans message d'absence.

### Dans le lecteur plein écran
- Une petite pastille discrète « Replay / podcast » apparaît pour la station en cours d'écoute, uniquement si un résultat existe. Elle ne déplace ni le nom de la station, ni le titre, ni Hiro.

### Ce que fait le bouton
- Podcast Sphere installée : elle s'ouvre directement sur le podcast.
- Podcast Sphere absente : ouverture de sa fiche Google Play (`https://play.google.com/store/apps/details?id=com.fhm.podcastsphere`).
- Sur Windows, Linux et le web : ouverture de la fiche Google Play.

### Règles retenues
- Gratuit pour tout le monde (c'est une vitrine pour Podcast Sphere), pas réservé à Premium.
- Masqué sur Google TV / Android TV et absent d'Android Auto.
- Aucune recherche au démarrage ni sur toute la liste : seulement à l'ouverture de la carte ou du lecteur plein écran, pour une station à la fois.
- Résultat gardé 7 jours par station sur l'appareil (y compris « rien trouvé »), donc affichage immédiat les fois suivantes et très peu d'appels à iTunes.
- Contre les faux positifs : le nom de la radio est nettoyé avant la recherche (FM, DAB+, fréquence, Live, HD, Stream, qualité…), les noms trop courts ou trop génériques ne lancent pas de recherche, et le podcast doit porter le nom de la radio dans son titre ou son auteur.
- Contre les podcasts abandonnés : un résultat dont le dernier épisode a plus de 120 jours est ignoré.
- En cas de panne réseau ou d'iTunes : rien ne s'affiche, aucun message d'erreur, nouvelle tentative à la prochaine ouverture.
- Textes dans les 17 langues.

### À prévoir ensuite dans Podcast Sphere
- Podcast Sphere ne sait pas encore s'ouvrir sur un podcast précis depuis une autre app. Tant que ce n'est pas fait, le bouton ouvrira sa fiche Google Play, même si elle est installée.
- Je fournirai un prompt prêt à coller dans le projet Podcast Sphere pour ajouter cette ouverture directe.

## 2. Rester à hauteur du favori modifié
- Après « Enregistrer » ou « Annuler », la liste reste exactement où elle était, au lieu de remonter en haut.
- Si l'enregistrement déplace la station (changement de collection, filtre actif), la liste se place sur cette station si elle est encore visible.
- Première étape : reproduire le retour en haut dans l'aperçu pour identifier la cause exacte. La page mémorise déjà la position et tente de la rétablir, mais cela ne suffit visiblement pas ; la cause la plus probable est le retour du focus à la fermeture de la carte, à confirmer.

## 3. Passage en 1.7.9 (42)
- Nouveau script `radiosphere_v1_7_9.ps1` (copie du 1.7.8, laissé intact) avec VersionName 1.7.9 et VersionCode 42.
- Numéro mis à jour partout : fenêtre de mise à jour, `public/version.json`, test de version, `VERSIONS.md`, `about.md`.
- Page de bienvenue : elle affiche encore « Radio Sphere v1.7.6 ». Elle passera à 1.7.9, et un test vérifiera désormais qu'elle suit le numéro de version, pour ne plus l'oublier.
- Notes de version Google Play dans les 17 langues, moins de 500 caractères chacune.

## Détails techniques
- `src/lib/podcastDiscovery.ts` : règles pures (`cleanStationName`, `isSearchable`, `isRelevant`, `isFresh`, cache `radiosphere_podcast_cache` avec expiration 7 jours) ; recherche iTunes `media=podcast&entity=podcast`, même méthode d'appel que Podcast Sphere ; requête annulée si la carte se ferme.
- Hook `usePodcastMatch(station)` partagé par `FavoriteEditModal` et `FullScreenPlayer` ; un composant commun pour l'encart, gaté par `tvMode.ts`.
- Ouverture : nouvelle méthode `openPodcastSphere` dans le `RadioAutoPlugin.java` existant (pas de nouveau fichier natif, donc pas de nouvelle étape de copie dans le `.ps1`) : `ACTION_VIEW` sur `podcastsphere://podcast?id=<collectionId>&feed=<feedUrl>` limité au package `com.fhm.podcastsphere`, repli sur la fiche Play si aucune activité ne répond. Hors Android : même ouverture de lien que `OtherAppsModal`. Aucune permission ajoutée.
- Position de la liste : `onCloseAutoFocus` neutralisé sur la carte et rétablissement de `scrollTop` après le rendu dans `LibraryPage`, ajustés selon la cause constatée ; vérification dans l'aperçu avec une longue liste, pour Enregistrer et pour Annuler.
- Tests : nettoyage du nom, pertinence, fraîcheur 120 jours, expiration du cache 7 jours, construction du lien, numéro de la page de bienvenue.
- `AGENTS.md` : une règle pour le module de recherche de podcast et une pour le numéro de la page de bienvenue ; mémoire : règles de la passerelle Podcast Sphere.

## Non vérifiable ici
- L'ouverture réelle de Podcast Sphere ou de Google Play depuis un téléphone : à tester après le build.
