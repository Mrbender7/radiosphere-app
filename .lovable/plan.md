## Diagnostic

Tu as raison : au démarrage du véhicule, Next/Previous au volant ne navigue PAS dans les Favoris comme prévu, et ce **indépendamment** de la suppression du menu "Top Stations". Voici pourquoi.

### Ce qui se passe au démarrage du véhicule

1. La voiture se connecte au téléphone, la WebView relance la dernière station via le mode "miroir" : JS appelle `notifyNativePlaybackState(...)` → `RadioAutoPlugin.notifyPlaybackState` → envoie un `Intent ACTION_UPDATE` au service.
2. Côté service (`RadioBrowserService.onStartCommand` → `updateMirrorSessionAndNotification`), on **met seulement à jour la MediaSession et la notification** (titre, artwork, état playing). 
3. **La file de lecture `playbackQueue` n'est jamais touchée dans ce chemin.** Elle reste vide, ou pire, elle garde l'état stale d'une session précédente (par ex. l'ancien "Top Stations" lorsqu'il existait encore, ou une liste de browsing périmée).
4. Quand tu appuies Next/Prev au volant → `onSkipToNext` / `onSkipToPrevious` itère sur ce `playbackQueue` stale → comportement aléatoire, exactement ce que tu décris.

La logique `updatePlaybackQueueFor()` qui prend correctement les Favoris en priorité **n'est appelée que depuis `playStation()`**, donc uniquement quand la lecture passe par l'écran Android Auto (`onPlayFromMediaId`). Le mode miroir (démarrage véhicule) la contourne entièrement.

C'est aussi pour ça que tu observes que naviguer **dans le menu Favoris à l'écran** fonctionne parfaitement : ce chemin-là passe bien par `onPlayFromMediaId` → `playStation` → `updatePlaybackQueueFor` → queue = Favoris.

### Pourquoi ton souvenir de "Top Stations" est cohérent

Avant v1.3.2, si la dernière station écoutée venait du menu Top Stations, `currentStations` (browsing list) contenait cette liste, et `updatePlaybackQueueFor` tombait sur le fallback "browsing list" — donc Next/Prev naviguait dans Top Stations. Maintenant que Top Stations est supprimé, le bug subsiste sous une autre forme : la queue reste vide ou stale au démarrage véhicule.

## Correctif proposé

**Toujours réamorcer la file de lecture vers les Favoris au démarrage du mode miroir**, et de manière défensive sur `onPlay()` quand la queue est vide.

### 1. `android-auto/RadioBrowserService.java`

a) Dans `onStartCommand` (branche `ACTION_UPDATE`, mode miroir) : après avoir mis à jour la MediaSession, **ré-aligner `playbackQueue` sur les Favoris** en cherchant la station courante dedans. Si la station n'est pas dans les Favoris → la queue = Favoris quand même, avec `playbackIndex = -1` (de sorte que Next saute au premier favori, Previous au dernier). Si Favoris vide → fallback queue d'1 élément (la station courante) pour ne pas casser.

b) Dans `onPlay()` (callback MediaSession) : si `playbackQueue.isEmpty()`, appeler le même réamorçage avant de laisser `onSkipToNext/Previous` opérer.

c) Refactor : extraire la logique en `seedPlaybackQueueFromFavorites(StationData currentStationOrNull)` réutilisable, et l'appeler aussi en fin de `updateMirrorSessionAndNotification` (ou juste après, dans `ACTION_UPDATE`).

d) Stocker dans `currentStation` les infos minimales reçues par le mode miroir (id, name, streamUrl, logo, country, tags) afin que `seedPlaybackQueueFromFavorites` puisse fonctionner même sans avoir lu via `playStation`. On peut récupérer l'id via le payload `KEY_PLAYBACK_STATE` déjà persisté par `RadioAutoPlugin.notifyPlaybackState`.

e) Étendre `RadioAutoPlugin.notifyPlaybackState` pour passer aussi `stationId` dans l'`Intent ACTION_UPDATE` (extras), pour que le service puisse matcher dans les Favoris sans relire le JSON.

### 2. `android-auto/RadioAutoPlugin.java`

Ajouter `serviceIntent.putExtra("station_id", stationId);` (et idéalement `stream_url`, `country`, `tags`) dans `notifyPlaybackState`, pour que le service ait tout le contexte nécessaire au seed de la queue.

### 3. Versionning

- Bump v1.3.4 (VersionCode 16)
- `public/version.json` → `1.3.4`, message : "Correctif Android Auto : Next/Précédent au volant navigue maintenant dans les Favoris dès le démarrage du véhicule."
- `VERSIONS.md` : ajouter entrée v1.3.4
- Créer `radiosphere_v1_3_4.ps1` (copie de v1.3.3, VersionCode 16)
- Archiver `radiosphere_v1_3_3.ps1` dans `archives/`

### Fichiers modifiés
- `android-auto/RadioBrowserService.java` (logique de seed + appels)
- `android-auto/RadioAutoPlugin.java` (extras supplémentaires dans l'intent)
- `public/version.json`, `VERSIONS.md`, `.lovable/changelog.md`
- Création `radiosphere_v1_3_4.ps1`, archive `radiosphere_v1_3_3.ps1`

## Comportement attendu après correctif

| Situation | Next/Prev au volant |
|---|---|
| Démarrage véhicule, dernière station = un favori | Navigue dans Favoris à partir de cette station ✓ |
| Démarrage véhicule, dernière station PAS dans Favoris | Saute au 1er favori (Next) / dernier (Prev) ✓ |
| Aucun favori enregistré | Reste sur la station courante (no-op sûr) ✓ |
| Lecture lancée depuis le menu Favoris à l'écran | Inchangé, navigue dans Favoris ✓ (déjà OK) |
| Lecture lancée depuis Récents ou Découvertes à l'écran | Inchangé, navigue dans la liste browsée ✓ (déjà OK) |
