## Diagnostic

**Bug 1 — Play ne démarre pas au boot AA**
Au démarrage à froid d'Android Auto, l'OS réveille `RadioBrowserService` via `MediaBrowserServiceCompat` et restaure l'UI "dernière station" depuis sa propre persistance MediaSession. Mais côté service :
- `currentStation == null` (rien n'a encore été pushé par le JS, le WebView n'est pas chargé)
- `mirrorMode == false`
- ExoPlayer n'a aucun `MediaItem` préparé

Quand l'utilisateur appuie sur Play, `onPlay()` (RadioBrowserService.java:894) tombe dans la branche `currentStation != null` → fausse, puis appelle `requestAudioFocus()` + `player.play()` sur un player vide → silence. Aucun fallback ne ré-hydrate la dernière station.

**Bug 2 — Skip volant zappe dans tous les favoris au lieu de la liste AA**
En mode mirror, le JS gère bien Next/Prev avec la queue filtrée AA (`autoFavoritesRef`). Mais quand la lecture est lancée par le WebView au démarrage du véhicule, le service n'a pas toujours reçu `ACTION_UPDATE` avant le premier skip → `mirrorMode == false` → fallback natif → `seedPlaybackQueueFromFavorites()` appelle `loadAllFavorites()` qui retourne **tous** les favoris (KEY_ALL_FAVORITES), pas la liste AA-flaggée. C'est cohérent avec ton observation.

PS1 `radiosphere_v1_4_2.ps1` : RAS sur la copie `android-auto/` et le manifeste. Juste un bump 1.4.3 / 21 + nouvelle entrée changelog.

## Correctifs

### 1. `android-auto/RadioBrowserService.java`

**(a) Persister la dernière station jouée**
- Nouvelle clé SharedPreferences `KEY_LAST_STATION` (JSON sérialisé de `StationData`).
- Dans `playStation()` : écrire la station courante dans la prefs juste après `currentStation = station`.
- Nouvelle méthode privée `loadLastStation()` qui lit cette prefs et retourne un `StationData` (ou null).

**(b) Fallback Play sur cold boot AA**
Dans `onPlay()`, avant la branche `mirrorMode` :
```
if (!mirrorMode && currentStation == null) {
    StationData last = loadLastStation();
    if (last == null) {
        // 2nd chance: premier des recents puis premier favori AA
        List<StationData> recents = loadStations(KEY_RECENTS);
        if (!recents.isEmpty()) last = recents.get(0);
        else {
            List<StationData> favs = loadStations(KEY_FAVORITES);
            if (!favs.isEmpty()) last = favs.get(0);
        }
    }
    if (last != null) {
        playStation(last);
        return;
    }
}
```
Même garde dans `onPause()`/`onStop()` non nécessaire (pas de bug).

**(c) Restaurer la métadonnée à `onCreate()`**
À la fin de l'initialisation du `MediaSession`, si `loadLastStation()` renvoie une station, peupler `mediaSession.setMetadata(...)` avec ses infos et `updatePlaybackState(STATE_PAUSED)`. Ça garantit que l'UI AA affiche bien la bonne station ET que `currentStation` est pré-rempli avant même que l'utilisateur n'appuie sur Play (rend le fallback (b) redondant dans le cas nominal, mais on garde les deux par sécurité).

**(d) Skip natif sur liste AA-flaggée**
Remplacer `loadAllFavorites()` par `loadStations(KEY_FAVORITES)` dans :
- `seedPlaybackQueueFromFavorites()` (ligne 1370)
- `updatePlaybackQueueFor()` (ligne 1330)
- `onPlayFromSearch()` fallback (ligne 974)
- `onPlayFromMediaId()` recents fallback reste sur KEY_RECENTS (inchangé)

Conséquence : le Next/Prev volant — qu'on soit en mirror mode (queue JS = AA-flaggée) ou en mode natif (queue native = AA-flaggée) — utilise toujours la même liste curée par l'utilisateur. `KEY_ALL_FAVORITES` devient inutilisée ; on garde le champ et la méthode `syncAllFavorites` pour compat ascendante mais on ne s'en sert plus.

### 2. Bump version 1.4.3 (21)

- **Renommer** `radiosphere_v1_4_2.ps1` → `archives/radiosphere_v1_4_2.ps1`.
- **Créer** `radiosphere_v1_4_3.ps1` (copie + `$VersionCode = 21`, `$VersionName = "1.4.3"`, dossier projet `radiosphere_v1_4_3`, commentaire d'entête mis à jour).
- **`public/version.json`** : `latestVersion = "1.4.3"`, releaseNotes décrivant les 2 fix AA.
- **`src/components/UpdateModal.tsx`** : `CURRENT_APP_VERSION = "1.4.3"`.
- **Mémoires** : mettre à jour `mem://technical/android-auto-skip-queue` (queue = favoris AA-flaggés, plus la liste complète) et créer une entrée `mem://technical/android-auto-cold-boot` documentant la persistance `KEY_LAST_STATION` + le fallback `onPlay`.

## Validation post-build (à toi de tester en voiture)

1. App fermée côté téléphone → démarrer le moteur → AA affiche la dernière station → appuyer Play → la lecture démarre directement (sans passer par Favoris).
2. Démarrer une station depuis le téléphone, monter en voiture, appuyer Next au volant → zappe uniquement dans les stations AA-flaggées.
3. Logcat à filtrer sur `RadioBrowserService` :
   - `onPlay: currentStation null → recovering last=<nom>` puis `playStation: <nom>`
   - `[seed] queue = FAVORITES (N)` où N = nombre de favoris AA-flaggés, pas le total.

## Hors scope (volontairement non touché)

- Le double `requestAudioFocus` mentionné dans `.lovable/plan.md` point 4 — pas lié aux 2 bugs observés ce matin, on le traitera si ça remonte.
- L'event `androidAutoConnection` — déjà en place, fonctionne.
