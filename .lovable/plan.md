## Contexte

Le service natif Android `android-auto/RadioBrowserService.java` gère ExoPlayer (v2.19.1) pour Android Auto + le mode "mirror" depuis la WebView. Deux bugs natifs à corriger :

1. **Audio Becoming Noisy** : à la coupure du moteur (déconnexion BT/Auto), le son bascule sur le HP du téléphone. Un receiver `ACTION_AUDIO_BECOMING_NOISY` existe déjà (l.319-335) mais on ne s'appuie pas sur la gestion native d'ExoPlayer, qui est plus fiable (notamment quand l'app est en background et que le receiver custom peut tarder).
2. **Coupures réseau / pre-roll ads** : `onPlayerError` (l.792) ne tente qu'un *protocol fallback* (http↔https) puis abandonne. Aucune logique de reconnexion réseau (handover 4G, micro-coupure pub→flux). Le `LoadControl` est celui par défaut, peu tolérant aux délais sur stream radio.

## Modifications dans `android-auto/RadioBrowserService.java`

### 1. Initialisation de l'ExoPlayer (l.305)

Remplacer :
```java
player = new ExoPlayer.Builder(this).build();
```
par un builder qui :
- Active `setHandleAudioBecomingNoisy(true)` (ExoPlayer pause automatiquement à la déconnexion casque/BT — backup natif du receiver custom).
- Active `setHandleAudioFocus(true)` via `setAudioAttributes(AudioAttributes(USAGE_MEDIA, CONTENT_TYPE_MUSIC), true)` pour que MediaSession/ExoPlayer gèrent l'AudioFocus de façon cohérente.
- Utilise un `DefaultLoadControl` assoupli pour streams radio :
  - `minBufferMs = 15000`, `maxBufferMs = 50000`
  - `bufferForPlaybackMs = 2500`, `bufferForPlaybackAfterRebufferMs = 5000`

Le receiver `ACTION_AUDIO_BECOMING_NOISY` reste en place (il sert aussi à notifier la WebView via `notifyJsVehicleDisconnected()`), mais ExoPlayer aura sa propre garde.

### 2. Reconnexion automatique dans `onPlayerError` (l.791-801)

Ajouter une logique avec compteur de retries :
- Nouvelle variable `private int reconnectAttempts = 0;` et constante `MAX_RECONNECT_ATTEMPTS = 3`.
- Reset de `reconnectAttempts` à 0 dans `STATE_READY` (l.768) lorsque la lecture reprend.
- Dans `onPlayerError` :
  - Identifier les erreurs récupérables (réseau / IO) :
    - `ERROR_CODE_IO_NETWORK_CONNECTION_FAILED`
    - `ERROR_CODE_IO_NETWORK_CONNECTION_TIMEOUT`
    - `ERROR_CODE_IO_BAD_HTTP_STATUS` (sauf 4xx définitives)
    - `ERROR_CODE_IO_UNSPECIFIED`
    - `ERROR_CODE_PARSING_CONTAINER_MALFORMED` (typique fin de pre-roll)
  - Si récupérable et `reconnectAttempts < MAX_RECONNECT_ATTEMPTS` :
    - `reconnectAttempts++`
    - backoff exponentiel : `handler.postDelayed(...)` à 1s, 3s, 6s
    - `player.stop(); player.clearMediaItems(); player.setMediaItem(...); player.prepare(); player.play();` avec l'URL résolue de `currentStation`.
    - `updatePlaybackState(STATE_BUFFERING)` pendant l'attente.
  - Sinon, fallback existant `tryProtocolFallback()` puis `STATE_ERROR`.

### 3. Vérification du callback MediaSession

Confirmer que `mediaSessionCallback.onPause()` appelle bien `player.pause()` + `abandonAudioFocus()` côté MediaSession (à vérifier dans la suite du fichier ; ajuster si la chaîne AudioFocus ne pause pas le flux). C'est déjà le cas via `audioFocusChangeListener` (l.184), donc rien à changer sauf si un trou est trouvé à l'inspection finale.

## Versionning

Conformément à la règle mémoire : **ne pas bumper VersionName/VersionCode** sans confirmation. Ces fixes sont critiques mais on cumule dans la version `1.3.3` non publiée actuelle (script `radiosphere_v1_3_3.ps1`). Je mettrai juste à jour le commentaire d'en-tête du service (`v2.5.4` interne) et la note du script PS1.

**Question** : on cumule dans 1.3.3 (par défaut) ou tu veux qu'on bumpe ?

## Détails techniques

- ExoPlayer 2.19.1 → `setHandleAudioBecomingNoisy`, `setAudioAttributes(attrs, true)`, `DefaultLoadControl.Builder().setBufferDurationsMs(...)` sont tous disponibles.
- Aucun nouveau import requis hormis `com.google.android.exoplayer2.DefaultLoadControl`, `com.google.android.exoplayer2.audio.AudioAttributes`, `com.google.android.exoplayer2.C`.
- Aucun changement côté TS / WebView.
