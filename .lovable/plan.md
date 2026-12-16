# Radio Sphere 1.8.3 (46) — nouvel artwork des stations

## Objectif

Remplacer partout l’ancienne radio électrisée par la nouvelle sphère simplifiée fournie, uniquement lorsqu’une station n’a pas de logo ou que son image ne peut pas être chargée.

La version passe à **1.8.3 — versionCode 46**, avec un nouveau script `radiosphere_v1_8_3.ps1`. Les vrais logos des stations, leurs adresses et les règles de lecture ne changent pas.

## 1. Préparer la nouvelle image

- Recadrer l’image carrée de 1920 × 1920 autour de la sphère, en conservant seulement une fine marge noire : le symbole restera lisible dans les petites vignettes.
- Produire des fichiers carrés et allégés pour le Web et Android, sans agrandir artificiellement l’image lors de l’affichage.
- Conserver les cadres, arrondis, proportions et modes de recadrage existants ; aucune modification de mise en page n’est prévue.
- Remplacer aussi la ressource native actuellement enregistrée sous le nom `station_placeholder.jpg`, en lui donnant un contenu et un poids adaptés à Android.

## 2. Remplacer le visuel sur toutes les surfaces existantes

### Application Web, smartphone, tablette et Google TV

Le nouvel artwork couvrira :
- les cartes de stations de l’accueil, de la recherche et des favoris, y compris leurs variantes Google TV, via `SmartArtwork` ;
- le mini-lecteur et le lecteur plein écran ;
- l’historique des titres ;
- la cassette de la TimeBack Machine lorsque le logo distant échoue ;
- le préchargement initial de l’image dans `Index.tsx`.

Les deux cas seront traités partout : station sans logo et logo présent mais inaccessible. Aucun comportement propre à la télécommande ou à la TV ne sera modifié.

### Android Auto et notifications Android

La nouvelle ressource native sera utilisée pour :
- les listes de stations et le lecteur Android Auto ;
- la notification multimédia et l’écran verrouillé ;
- les stations récentes, favorites, recherchées et la reprise de lecture ;
- les états où l’artwork précédent doit être réinitialisé pour éviter de conserver le logo d’une autre station.

### Widget Android Lecture

Le widget utilisera la nouvelle image lorsqu’aucun logo de station n’est disponible, avec son fond sombre et son recadrage actuels. Le widget Réveil n’affiche pas cet artwork et reste inchangé.

### Chromecast

- Envoyer la nouvelle image au téléviseur lorsque la station n’a pas de logo, aussi bien depuis le Cast Web que depuis le Cast natif Android.
- Remplacer l’ancienne favicon du parcours Web par le nouvel artwork et fournir au téléviseur une adresse HTTPS publique, lisible hors de l’application.
- Dans le récepteur, afficher ce visuel si l’image est absente ou si le logo distant échoue, au lieu de laisser la vignette vide ; prévenir toute boucle si le secours lui-même ne charge pas.
- Reporter aussi cette modification dans **RadioSphere SITE**, qui héberge le récepteur réellement utilisé sur `radiosphere.be` : changer uniquement l’application ne mettra pas à jour la page du téléviseur.

### Notifications Windows/Linux

Remplacer l’icône générique de l’application par la nouvelle sphère dans les métadonnées de lecture lorsque la station n’a pas de logo. Le titre, la station, les commandes et l’état Lecture/Pause restent inchangés.

### Éléments de marque conservés

L’icône de l’application, la bannière TV, le logo de marque et le filigrane transparent des pages ne seront pas remplacés.

## 3. Version, packaging et documentation

- Créer `radiosphere_v1_8_3.ps1` avec **VersionName 1.8.3**, **VersionCode 46** et un nouveau dossier de sortie ; conserver le script 1.8.2 intact.
- Inclure la nouvelle image Web dans les médias copiés localement avant le build Android, afin qu’elle fonctionne aussi dans l’application compilée.
- Vérifier que le script copie bien la nouvelle ressource native dans `drawable` pour Android Auto, les notifications et le widget.
- Mettre à jour `CURRENT_APP_VERSION`, donc la page de bienvenue et la fenêtre de mise à jour, ainsi que `public/version.json`.
- Mettre à jour le test de version, le badge du README, `VERSIONS.md`, `about.md` et la mémoire décrivant la gestion des artworks.
- Préparer les notes Google Play 1.8.3 dans les **17 langues**, chacune sous la limite de 500 caractères.

## Détails techniques

- Créer un nouvel asset CDN pour l’image Web optimisée et faire pointer tous les imports de secours vers son `.asset.json` ; utiliser `.url` dans les composants.
- Ajouter ce média à la boucle de téléchargement local du script Android, comme pour les autres médias CDN, avant `npm run build`.
- Conserver séparément une adresse HTTPS publique du même asset pour les métadonnées Cast : une adresse locale Capacitor ne serait pas accessible au téléviseur.
- Faire passer le secours Windows/Linux par `MediaMetadata`, et le secours Cast Web/natif par leurs métadonnées d’image respectives, sans toucher à la résolution du flux audio.
- Remplacer `android-auto/res/drawable/station_placeholder.jpg` par une version recadrée et optimisée, sans renommer la ressource : les six utilisations natives existantes suivront automatiquement.
- Aucun scan d’artwork, cache réseau supplémentaire, nouvelle permission ou changement des règles de lecture n’est nécessaire.

## Vérifications

- Contrôler les dimensions, le format, le poids et le cadrage des fichiers générés.
- Ajouter un test vérifiant que toutes les références Web utilisent le nouvel asset et que le script 1.8.3 embarque les deux déclinaisons.
- Vérifier dans l’aperçu une station sans logo et une station avec une adresse d’image volontairement invalide : petites cartes, mini-lecteur, plein écran, historique et cassette.
- Capturer le rendu téléphone, tablette et Google TV, avec les thèmes standard et Premium, sans modifier la navigation TV.
- Tester les métadonnées Windows/Linux et Cast Web/natif avec une station sans logo, puis simuler un logo en erreur dans le récepteur Chromecast.
- Exécuter les tests ciblés puis la suite complète et vérifier le build Web et les 17 notes de version.
- Après compilation par Franck, vérifier sur Android : notification, écran verrouillé, widget Lecture, Android Auto et vraie session Chromecast, notamment après passage d’une station avec logo à une station sans logo. Ces rendus natifs ne pourront pas être validés définitivement dans le sandbox.
- Déployer séparément le récepteur depuis RadioSphere SITE, puis vérifier son affichage sur le téléviseur ; cette étape ne sera pas accomplie par le build Android de Radio Sphere.
