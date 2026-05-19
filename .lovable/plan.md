## Audit Android Auto — diagnostic et plan de correctif

### Réponse rapide à ta question
Oui, RadioSphere **a déjà** un vrai service en arrière-plan style Spotify/TuneIn :
`RadioBrowserService` (Java) est un `MediaBrowserServiceCompat` + foreground service `mediaPlayback` (Android 14+ conforme) avec `MediaSessionCompat`, ExoPlayer natif, gestion AudioFocus, AudioBecomingNoisy, auto-reconnect 3×, notification MediaStyle… Le problème n'est donc **pas** l'absence de service, mais une **coexistence mal gérée entre deux moteurs audio** : le `<audio>` du WebView (côté JS, `PlayerContext`) et l'ExoPlayer natif (côté service).

### Diagnostic des deux bugs observés

**Bug 1 — « la station démarre puis se coupe » quand on lance depuis l'écran voiture**

Séquence actuelle :
1. AA appelle `onPlayFromMediaId` → `mirrorMode = false` → `playStation()` → ExoPlayer demande l'AudioFocus et joue.
2. MAIS le WebView reste vivant : son `silentAudio` (data-URI en boucle, volume 0.01) tourne, le `audioRef` HTMLAudio est encore en mémoire, et le `heartbeat` continue.
3. ExoPlayer obtient AUDIOFOCUS_GAIN → le silent loop / autre `<audio>` JS perd le focus → renvoie immédiatement un AUDIOFOCUS_LOSS qui repasse vers ExoPlayer via `audioFocusChangeListener` → **`player.pause()`** ligne 207 → STATE_PAUSED → on entend juste le tout début du flux puis silence.
4. Le JS n'est jamais informé que le natif a pris la main → à la moindre interaction WebView, `pushNative()` est rappelé avec ACTION_UPDATE → `mirrorMode` repasse à `true` et toute la session bascule en miroir, ce qui explique pourquoi la navigation dans la liste AA fonctionne (browse tree) mais aucune lecture native ne tient.

**Bug 2 — « lancé depuis le téléphone, impossible de changer de station avec le volant »**

Séquence actuelle :
1. JS joue la station via son `<audio>`, envoie `notifyPlaybackState` → service reçoit `ACTION_UPDATE` → **`mirrorMode = true`**.
2. Sur appui volant/écran, `onSkipToNext` → mirror mode → `notifyJsCommand("next")` → listener JS `mediaCommand`.
3. Le listener appelle `getNativeMediaQueue()` qui ne renvoie **que les favoris marqués `isAndroidAuto === true`** (cf. `FavoritesContext.tsx` ligne 38–43 + `nativeMediaQueue.ts`).
4. Si l'utilisateur n'a flaggé aucune (ou une seule) station pour AA, la queue est vide ou d'un seul élément → `console.warn("ignored: empty queue")` → **aucun changement**.
5. Le `pause` fonctionne car il transite vers `handlePause()` JS qui agit sur le `<audio>` actif — c'est cohérent avec ton observation.

### Audit du script `radiosphere_v1_4_0.ps1`

RAS côté AA : la copie depuis `android-auto/` est faite après chaque sync (lignes 667–673 et 925–932), `foregroundServiceType="mediaPlayback"` est posé (ligne 441), permissions `FOREGROUND_SERVICE` + `FOREGROUND_SERVICE_MEDIA_PLAYBACK` présentes, plugins `RadioAutoPlugin` et `CastPlugin` enregistrés dans `MainActivity`. **Aucune correction nécessaire dans le PS1 pour ces deux bugs**, ils sont 100 % dans le Java + le JS.

### Plan de correctif proposé

**Objectif** : faire du `RadioBrowserService` la **seule source audio active dès qu'Android Auto est connecté**, et corriger la queue Next/Prev volant quel que soit le mode.

1. **Détecter la connexion AA côté natif**
   - Dans `RadioBrowserService.onGetRoot(clientPackageName, …)`, identifier les packages Android Auto (`com.google.android.projection.gearhead`, `com.google.android.googlequicksearchbox`, `com.google.android.carassistant`) et exposer un `static boolean androidAutoConnected`.
   - Émettre vers JS un nouvel event `androidAutoConnection` (`{ connected: true|false }`) via `RadioAutoPlugin.notifyListenersExternal`.

2. **Côté JS — mettre le `<audio>` WebView en sommeil quand AA est connecté**
   - Dans `PlayerContext`, ajouter un listener `androidAutoConnection`.
   - Quand `connected = true` : `audioRef.pause()` + `removeAttribute('src')` + `stopSilentLoop()` + arrêter heartbeat, MAIS ne pas remettre `isPlaying = false` côté UI (l'utilisateur doit voir « lecture en cours » dans le téléphone).
   - Si une station joue déjà au moment de la connexion, déléguer la lecture au natif via une nouvelle méthode plugin `playStationNative({ stationId, name, streamUrl, logo, country, tags })` qui démarre le service avec une action `ACTION_PLAY_STATION` → bascule `mirrorMode = false` et appelle `playStation()`.
   - Quand `connected = false` : laisser le natif en mirror mode comme aujourd'hui.

3. **Côté natif — nouvelle action `ACTION_PLAY_STATION`**
   - Dans `onStartCommand`, gérer un payload identique à `ACTION_UPDATE` mais qui force `mirrorMode = false`, construit la `StationData` et appelle `playStation()`.

4. **Côté natif — supprimer la double-pression d'AudioFocus**
   - `requestAudioFocus()` est appelé deux fois pour un même cycle (dans `playStation` ligne 1281 puis dans `onPlay` ligne 777). Garder uniquement celui de `playStation` et retirer celui de `onPlay` quand `mirrorMode == false` et qu'une session est déjà active.
   - Dans `audioFocusChangeListener`, ne pas appeler `player.pause()` sur `AUDIOFOCUS_LOSS_TRANSIENT` quand `androidAutoConnected == true` : juste baisser le volume (duck) — AA fait beaucoup de focus transient pour les bips/navigation, et c'est probablement le facteur aggravant du bug 1.

5. **Corriger la queue Next/Prev (bug 2)**
   - Dans `nativeMediaQueue.ts` / `FavoritesContext.tsx` : quand `androidAutoConnected == true`, exposer **tous les favoris** (pas seulement `isAndroidAuto === true`) car en voiture l'utilisateur s'attend à zapper dans toute sa liste. Conserver le filtre uniquement pour la **construction du browse tree** AA (ce qui est déjà fait dans `RadioBrowserService` via `syncFavorites` + payload filtré).
   - Alternative plus simple : ajouter un fallback côté natif `onSkipToNext/Previous` qui, si le mirror-mode JS ne répond pas dans 500 ms (queue vide), bascule sur la liste complète des favoris natifs et appelle `playStation()` lui-même.

6. **Petits durcissements**
   - `onPlayFromMediaId` : avant `playStation()`, envoyer `notifyJsCommand("pause")` au JS pour qu'il libère son `<audio>` proprement — au cas où l'event `androidAutoConnection` aurait raté.
   - Logguer `androidAutoConnected` dans chaque `onSkipTo*` et chaque changement de focus pour diagnostiquer en logcat la prochaine fois.

### Détails techniques (section pour Lovable côté code)

Fichiers touchés :
- `android-auto/RadioBrowserService.java` : `onGetRoot`, nouveau `ACTION_PLAY_STATION`, ajustement `audioFocusChangeListener`, suppression du double `requestAudioFocus`, fallback Skip.
- `android-auto/RadioAutoPlugin.java` : nouvelle méthode `playStationNative`, helper pour émettre `androidAutoConnection`.
- `src/plugins/RadioAutoPlugin.ts` : ajout du type d'event `androidAutoConnection`, ajout `playStationNative()`.
- `src/contexts/PlayerContext.tsx` : listener `androidAutoConnection`, branchement `playStationNative` quand `connected = true`, garde sur `pushNative` pour ne pas réécrire ACTION_UPDATE pendant que le natif joue.
- `src/lib/nativeMediaQueue.ts` + `src/contexts/FavoritesContext.tsx` : fournisseur dynamique qui renvoie tous les favoris quand AA est connecté.
- `radiosphere_v1_4_0.ps1` : **aucun changement structurel** ; juste ajouter dans le commentaire de tête « v1.4.x — AA dual-engine fix : delegate WebView playback to native service when AA is connected ». Pas de bump de version sans ta confirmation (cf. règle mémoire).

### Validation
- Logcat filtré `RadioBrowserService|RadioSphere` doit montrer :
  - À la connexion AA : `androidAutoConnected=true` + `[RadioSphere] AA connected — releasing WebView audio`.
  - Au tap d'une station AA : `playStation:` puis `onPlaybackStateChanged: 2` → `3`, **sans** `AUDIOFOCUS_LOSS` parasite.
  - Au skip volant : `skipToNext -> index N/M` sur la **liste complète** des favoris.
- Test manuel à faire après build : lecture depuis AA (doit tenir), lecture lancée depuis téléphone puis skip volant (doit zapper).
