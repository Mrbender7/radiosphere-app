# Titre en cours de lecture + historique des chansons

## Ce que tu as décidé

- Titre de la chanson en direct : gratuit pour tout le monde.
- Historique des chansons écoutées : réservé au Premium.
- Dans l'app, la station reste en grand ; la chanson va sur la petite ligne du dessous.
- Actions sur une chanson de l'historique : copier le titre, chercher sur YouTube, chercher sur Spotify, relancer la station.

## Constat de départ (vérifié dans le code)

- L'app ne lit aujourd'hui aucun titre de chanson.
- Mini lecteur : nom de la station en grand, genres en petit.
- Plein écran : nom de la station, puis pastilles de genres.
- Notification et écran de verrouillage : nom de la station en titre, « Radio Sphere » en dessous, « Live ».
- Android Auto : même affichage que la notification.

## Ce que l'utilisateur verra

### Mini lecteur

```text
[logo] ▮▮▮  Nom de la station (grand, dégradé, inchangé)      ♡  ▶
            ♪ Dua Lipa – Houdini  (petite ligne, tronquée)
```

- La petite ligne affiche la chanson à la place des genres quand elle est connue.
- Pas de second texte défilant : la ligne est coupée par « … » si elle est trop longue.
- Sans titre connu : les genres reviennent, exactement comme aujourd'hui.
- Pendant un Cast, le nom de l'appareil reste affiché en premier sur cette ligne.

### Plein écran

```text
            EN COURS DE LECTURE              [cast] [partage]
                                             [www]  [historique]
                 [ logo ]
                  • LIVE
        Nom de la station (grand, inchangé)
          ♪ Dua Lipa – Houdini   (une ligne, discrète)
            [pop] [dance] [hits]   (pastilles sur une seule ligne)
```

- Une seule ligne ajoutée sous le nom de la station, en texte clair sans cadre ni fond.
- Les pastilles de genres restent cliquables, limitées à une ligne (3 au lieu de 4) pour ne pas pousser le reste vers le bas.
- Un petit bouton « historique » rejoint les boutons ronds existants en haut à droite, dans le même style.
- Changement de chanson : fondu doux, aucun saut de mise en page (la ligne garde sa hauteur).
- Sans titre connu : la ligne disparaît, l'écran est identique à aujourd'hui.

### Notification, écran de verrouillage, Android Auto

| | Aujourd'hui | Avec un titre connu |
|---|---|---|
| Ligne 1 | Nom de la station | Dua Lipa – Houdini |
| Ligne 2 | Radio Sphere | Nom de la station |
| Image | Logo de la station | Logo de la station (inchangé) |

- Sans titre connu : affichage actuel, rien ne change.
- Les boutons lecture / pause / suivant / précédent ne bougent pas.
- C'est la présentation habituelle des apps radio ; si tu préfères garder la station en ligne 1, c'est une inversion de deux lignes.

### Historique (Premium)

- Ouvert par le bouton « historique » du plein écran ; une entrée « Historique des chansons » est aussi ajoutée dans les réglages, sous le réveil.
- Fenêtre qui monte du bas, liste regroupée par jour : heure, chanson, artiste, petit logo et nom de la station.
- Un appui sur une ligne déplie quatre actions : Copier, YouTube, Spotify, Relancer la station.
- Bouton « Effacer l'historique » avec confirmation.
- 200 derniers titres conservés, sur l'appareil uniquement.
- Non-Premium : le bouton porte un petit cadenas et ouvre la fenêtre Premium. Les titres sont déjà mémorisés, donc l'historique est rempli dès l'achat.

### Réglage

- Nouvel interrupteur « Afficher le titre en cours », activé par défaut, pour ceux qui veulent économiser leurs données mobiles.

## Limites à connaître

- Toutes les stations n'envoient pas le titre ; dans ce cas l'app reste comme aujourd'hui, sans ligne vide ni message d'erreur.
- Sur Android, la lecture du titre ouvre une courte connexion supplémentaire toutes les 20 secondes environ : légère consommation de données en plus.
- Pendant l'écoute en différé (TimeBack Machine), le titre est masqué : il correspondrait au direct, pas à ce qu'on entend.
- Chromecast : l'écran de la télé n'est pas modifié dans cette version.
- Windows et Linux : pas de titre en direct dans cette version (la lecture du titre passe par la partie Android) ; l'historique y reste vide.
- Le titre n'a pas de pochette d'album : on garde le logo de la station.

## Étapes de réalisation

1. Règle de nettoyage du titre (jingles, pubs, nom de la station répété, adresses web, texte vide) avec ses tests.
2. Lecture du titre côté Android, y compris app en arrière-plan et écran éteint.
3. Mise à jour de la notification, de l'écran de verrouillage et d'Android Auto.
4. Mini lecteur et plein écran.
5. Historique Premium, ses quatre actions et l'interrupteur des réglages.
6. Annonces Premium : page Premium, fenêtre d'achat, fenêtre « Nouveauté pour vous ! », guide utilisateur.
7. Traductions dans les 16 langues.
8. Script de build, `about.md`, `VERSIONS.md`.
9. Vérification dans l'aperçu (affichage simulé avec et sans titre, historique, verrou Premium), puis liste de tests à faire sur ton téléphone.

Numéro de version : je te demanderai à la fin si on cumule dans la 1.5.6 (30) ou si on passe à la suivante.

## Détails techniques

- **Lecture ICY native** : nouveau `android-auto/IcyMetadataReader.java`, piloté par `RadioBrowserService` (service de premier plan déjà vivant pendant la lecture WebView). Requête avec en-tête `Icy-MetaData: 1`, lecture jusqu'au premier bloc de métadonnées (`icy-metaint`), fermeture, nouvelle tentative toutes les ~20 s ; arrêt à la pause, au changement de station et à l'arrêt du service. Décodage UTF-8 avec repli Latin-1. Pas de lecture pour les flux HLS en v1. Si le serveur ne renvoie pas `icy-metaint`, arrêt des tentatives pour cette station.
- **Lecture native Android Auto** (ExoPlayer 2.19.1) : titre pris dans `Player.Listener.onMediaMetadataChanged`, sans seconde connexion.
- **Une seule règle de nettoyage** : `src/lib/songTitle.ts` (`cleanSongTitle(raw, stationName)` → `{ artist, title, display } | null`), miroir Java minimal `SongTitleCleaner.java` pour la notification quand l'app n'est pas ouverte (Android Auto) ; les deux changent ensemble, comme pour le réveil. Règle à consigner dans `AGENTS.md`.
- **Pont vers l'interface** : événement `nowPlaying` émis via `RadioAutoPlugin.notifyListenersExternal` ; pas de nouveau plugin Capacitor, donc pas de `registerPlugin` ni d'entrée manifest supplémentaire.
- **État** : `nowPlaying` exposé par `PlayerContext` (remis à zéro à chaque changement de station, pause longue, TBM en différé). `navigator.mediaSession.metadata` mis à jour aussi pour les plateformes non Android.
- **MediaSession / notification** : un seul point de construction dans `RadioBrowserService` (`METADATA_KEY_TITLE` = chanson, `METADATA_KEY_ARTIST` = station, `setContentTitle` / `setContentText` alignés) ; les quatre endroits qui construisent aujourd'hui les métadonnées passent par lui.
- **Historique** : `src/lib/songHistory.ts` (ajout, dédoublonnage du même titre consécutif sur la même station, plafond 200) + stockage `localStorage`, cohérent avec les favoris ; tests Vitest sur le dédoublonnage et le plafond.
- **Liens** : `https://www.youtube.com/results?search_query=…` et `https://open.spotify.com/search/…` ouverts avec `@capacitor/browser`.
- **Interface** : `SongHistorySheet.tsx`, ligne chanson dans `MiniPlayer.tsx` et `FullScreenPlayer.tsx`, entrée et interrupteur dans `SettingsPage.tsx`.
- **Script `.ps1`** : étapes de copie pour `IcyMetadataReader.java` et `SongTitleCleaner.java`, lignes de contrôle « [OK] Titre : … », liste de tests téléphone (titre affiché, écran verrouillé, app en arrière-plan, Android Auto, station sans titre, mode économie).
- **Non vérifiable ici** : le code Android ne peut pas être compilé ni exécuté dans cet environnement ; il sera relu statiquement et validé par ton build.

## Idées optionnelles (hors de ce plan)

- Afficher la chanson sur l'écran de la télé en Chromecast.
- Bouton « cœur » pour garder ses chansons préférées dans une liste à part.
- Titre en direct sur Windows et Linux.
