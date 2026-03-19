

## Problem Analysis

When the car engine stops (Bluetooth disconnects), audio resumes on the phone. Two root causes:

1. **RadioBrowserService.java (reference file)** has `player.play()` in `AUDIOFOCUS_GAIN` — this auto-resumes ExoPlayer when audio focus returns after BT disconnect. The PS1 already fixed this (line 824-825 only restores volume), but the reference file is out of sync.

2. **PlayerContext.tsx** — the `vehicleDisconnected` handler pauses HTML5 audio but **does not clear the `src`**. This leaves it vulnerable to auto-restart via:
   - `keepAlive` (visibilitychange) — 2-second guard expires quickly
   - `stalled`/`ended` handlers — 3-second guard also expires
   - `heartbeat` — checks every 10s, could trigger `reloadStream`

The user reports the phone plays the *phone's last station* (not the AA station), confirming that the old HTML5 audio source is still loaded and gets restarted.

---

## Plan

### 1. Fix RadioBrowserService.java (reference file)

Remove `player.play()` from `AUDIOFOCUS_GAIN` handler to match PS1:

```java
case AudioManager.AUDIOFOCUS_GAIN:
    player.setVolume(1.0f);
    // Do NOT auto-resume — prevents unwanted restart after vehicle disconnect
    break;
```

### 2. Fix PlayerContext.tsx — vehicleDisconnected handler

In the `vehicleDisconnected` listener (around line 329), after pausing audio, **also clear the source** to prevent any mechanism from restarting it:

```javascript
// Force local audio pause AND clear source
const audio = audioRef.current;
audio.pause();
audio.removeAttribute('src');
audio.load();
stopSilentLoop();
```

This ensures `keepAlive`, `stalled`, `ended`, and `heartbeat` cannot restart playback.

### 3. Verify PS1 is in sync

The PS1 already has the correct `AUDIOFOCUS_GAIN` handler (no `player.play()`). It also already has the `vehicleDisconnected` JS listener. The PS1 will need a matching update for the `PlayerContext.tsx` change — specifically the `audio.removeAttribute('src'); audio.load();` lines in the vehicleDisconnected handler section.

I'll check the PS1's PlayerContext generation to apply the same fix there.

---

## Files to modify

| File | Change |
|------|--------|
| `android-auto/RadioBrowserService.java` | Remove `player.play()` + `updatePlaybackState(PLAYING)` from `AUDIOFOCUS_GAIN` |
| `src/contexts/PlayerContext.tsx` | Clear audio src in `vehicleDisconnected` handler |
| `radiosphere_v1_2_1b.ps1` | Sync PlayerContext vehicleDisconnected handler to clear audio src |

