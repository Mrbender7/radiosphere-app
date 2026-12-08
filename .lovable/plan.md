# Android Auto : reprise au démarrage de la voiture et commandes au volant

## Ce que l'analyse a trouvé

Le problème vient de trois défauts dans la partie Android Auto de l'app (`android-auto/RadioBrowserService.java`) et d'un quatrième côté app.

1. **Bouton sur « pause » sans son.** À l'ouverture, l'app prépare la dernière station (nom et logo) mais ne charge pas son flux. Quand la voiture envoie « lecture » (reprise automatique ou appui sur le bouton), l'app répond « je joue » sans avoir rien à jouer. La reprise prévue en 1.4.3 n'est jamais atteinte, car elle ne se déclenche que si aucune station n'est préparée, or il y en a toujours une.
2. **Appuis suivants sans effet.** Si l'app était encore ouverte en arrière-plan sur le téléphone, elle reste en mode « le téléphone pilote le son » alors que la voiture vient de se connecter. Les commandes lecture, pause, suivant et précédent sont alors renvoyées vers l'écran du téléphone, qui a justement coupé son lecteur à la connexion de la voiture : rien ne se passe. Choisir une station dans le menu est aujourd'hui le seul geste qui sort de ce mode, ce qui explique votre contournement.
3. **Volant bloqué.** Même cause que le point 2 pour suivant/précédent. En plus, si aucune favorite n'est cochée pour Android Auto, la liste de navigation est vide et les touches ne font rien.
4. **Mauvaise « dernière station ».** La dernière station n'est mémorisée que lorsqu'elle a été lancée depuis la voiture. Une station écoutée sur le téléphone juste avant de monter en voiture n'est pas celle proposée.

## Ce qui va changer

1. **Lecture au démarrage** : dès que la voiture demande la lecture, la dernière station démarre vraiment. Le bouton affiche « chargement » puis « pause » seulement quand le son sort.
2. **Aucun démarrage non demandé** : l'app ne lance toujours rien d'elle-même à la connexion (règle Android Auto MA-1). Elle répond seulement à la demande de la voiture ou à votre appui.
3. **La voiture pilote dès sa connexion** : lecture, pause, suivant et précédent sont traités directement par la partie voiture, que l'app soit ouverte ou non sur le téléphone.
4. **Volant dès le premier écran** : suivant/précédent parcourent les favorites cochées pour Android Auto, en partant de la dernière station. Sans favorite cochée, ils parcourent les stations récentes.
5. **Dernière station réelle** : la station écoutée sur le téléphone est aussi mémorisée pour la voiture.
6. **État toujours exact** : si le son ne peut pas démarrer (flux mort, son pris par un appel), le bouton revient sur « lecture » au lieu de rester sur « pause ».
7. **Téléphone, Google TV, réveil et Chromecast** : aucun changement.

## Détails techniques

Fichier principal : `android-auto/RadioBrowserService.java`.

- `onGetRoot` : quand un client Android Auto est détecté, passer `mirrorMode = false` en plus de `androidAutoConnected = true`.
- Nouvelle méthode `shouldForwardToJs()` : vrai seulement si `mirrorMode && !androidAutoConnected && RadioAutoPlugin.getActiveInstance() != null`. Elle remplace les cinq tests `if (mirrorMode)` de `onPlay`, `onPause`, `onStop`, `onSkipToNext`, `onSkipToPrevious`. Une app fermée ne fait plus perdre de commande.
- `onPlay` natif : si `player.getMediaItemCount() == 0` ou `player.getPlaybackState() == Player.STATE_IDLE`, appeler `playStation(...)` avec `currentStation`, sinon dernière station, sinon première récente, sinon première favorite. Sinon `player.play()`. Ne plus écrire `STATE_PLAYING` à la main : `playerListener` le publie.
- Refus du focus audio dans `onPlay` et `playStation` : publier `STATE_PAUSED` et rafraîchir la notification en pause.
- `onPause` : annuler aussi la reprise différée (`playbackRequestSeq.incrementAndGet()`, `cancelReconnect()`, `resumeOnFocusGain = false`) pour qu'une pause pendant le chargement soit respectée.
- File de navigation : `seedPlaybackQueueFromFavorites` retombe sur `loadStations(KEY_RECENTS)` quand aucune favorite n'est disponible ; la file est préparée dans `onCreate` à partir de la dernière station.
- `ACTION_UPDATE` (lecture pilotée par le téléphone) : appeler `saveLastStation` quand `is_playing` est vrai.
- `updatePlaybackState` : ajouter `ACTION_PLAY_PAUSE` et `ACTION_PREPARE` aux actions déclarées (certaines touches de volant envoient la bascule lecture/pause).
- Lignes de journal `RadioSphereAA` à chaque décision (`forward`/`native`, raison), pour un diagnostic par logcat si un cas résiste.

Côté app (`src/contexts/PlayerContext.tsx`) :

- Mémoriser l'état « voiture connectée » reçu par `androidAutoConnection`. Tant qu'il est vrai, `play(station)` passe par `playStationNative` au lieu du lecteur de la page, pour qu'une station choisie sur le téléphone sorte bien par la voiture et s'affiche sur son écran.
- La règle « qui pilote » est isolée dans un petit module pur `src/lib/carPlayback.ts` avec son test, reflet de `shouldForwardToJs()` côté Java ; une ligne dans `AGENTS.md` demande de les modifier ensemble.

Livraison en 1.7.8 (41) :

- Nouveau script `radiosphere_v1_7_8.ps1` (copie du 1.7.7, laissé intact), `public/version.json`, `UpdateModal`, `src/test/releaseVersion.test.ts`, `VERSIONS.md`, `about.md`, mémoire Android Auto et notes Play Store dans les 17 langues.

## Limites à connaître

- Le code Android n'est pas compilé ni exécuté ici : la validation se fera dans votre voiture ou avec le simulateur Android Auto (Desktop Head Unit) après le build.
- La reprise automatique au démarrage dépend du réglage « Démarrer la musique automatiquement » d'Android Auto et de la voiture ; s'il est désactivé, un appui sur lecture ou sur une touche du volant suffira.

## Idée optionnelle

- Détecter la déconnexion d'une voiture sans fil plus sûrement (aujourd'hui l'app s'appuie sur la coupure audio). Cela demande une bibliothèque Android supplémentaire ; à décider après vos essais.
