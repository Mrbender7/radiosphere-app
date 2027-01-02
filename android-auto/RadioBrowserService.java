package com.fhm.radiosphere;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.AudioManager;
import android.media.AudioFocusRequest;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.support.v4.media.MediaBrowserCompat;
import android.support.v4.media.MediaDescriptionCompat;
import android.support.v4.media.MediaMetadataCompat;
import android.support.v4.media.session.MediaSessionCompat;
import android.support.v4.media.session.PlaybackStateCompat;
import android.util.Log;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.media.MediaBrowserServiceCompat;
import androidx.media.app.NotificationCompat.MediaStyle;
import com.google.android.exoplayer2.C;
import com.google.android.exoplayer2.DefaultLoadControl;
import com.google.android.exoplayer2.ExoPlayer;
import com.google.android.exoplayer2.LoadControl;
import com.google.android.exoplayer2.MediaItem;
import com.google.android.exoplayer2.PlaybackException;
import com.google.android.exoplayer2.Player;
import com.google.android.exoplayer2.audio.AudioAttributes;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicInteger;
import android.content.BroadcastReceiver;
import android.content.IntentFilter;

/**
 * RadioBrowserService - Unified media service for RadioSphere.
 *
 * Handles BOTH Android Auto (browse tree + ExoPlayer) AND standard notification
 * (mirror mode from WebView via RadioAutoPlugin intents).
 *
 * v2.5.4: ExoPlayer hardening — setHandleAudioBecomingNoisy + AudioFocus via AudioAttributes,
 *         relaxed DefaultLoadControl (15s/50s/2.5s/5s), auto-reconnect with backoff (1s/3s/6s)
 *         on transient IO/parsing errors and unexpected STATE_ENDED (4G handover, pre-roll ads).
 * v2.5.3: Added AUDIO_BECOMING_NOISY receiver for vehicle disconnect silence.
 * v1.3.2: Replaced "Top Stations" menu with country-filterable "Découvertes" (10 max).
 *         New menu order: Favoris -> Récents -> Découvertes.
 */
public class RadioBrowserService extends MediaBrowserServiceCompat {

    private static final String TAG = "RadioBrowserService";
    private static final String ROOT_ID = "root";
    private static final String FAVORITES_ID = "favorites";
    private static final String RECENTS_ID = "recents";
    // v1.3.2: Replaced Top Stations menu with country-filterable Discoveries (10 max).
    private static final String DISCOVERIES_ID = "discoveries";

    private static final String STATION_PREFIX = "station:";

    private static final String PREFS_NAME = "RadioAutoPrefs";
    private static final String KEY_FAVORITES = "favorites_json";
    private static final String KEY_RECENTS = "recents_json";
    // v1.4.3: Last station actually played (persisted) — restored on AA cold boot
    // so onPlay() has a valid station to start when the WebView hasn't pushed anything yet.
    private static final String KEY_LAST_STATION = "last_station_json";
    private static final String KEY_DISCOVERIES_COUNTRY = "discoveries_country";
    private static final int DISCOVERIES_LIMIT = 10;

    private static final String USER_AGENT = "RadioSphere/1.0";
    private static final int STREAM_BUFFER_TIMEOUT_MS = 8000;
    private static final int RESOLVE_TIMEOUT_MS = 8000;
    private static final int NETWORK_TIMEOUT_MS = 5000;

    // Foreground service notification
    private static final String AUTO_CHANNEL_ID = "radio_auto_playback";
    private static final int AUTO_NOTIFICATION_ID = 3001;
    private boolean foregroundStarted = false;

    // Mirror mode constants (replaces MediaPlaybackService)
    public static final String ACTION_UPDATE = "com.fhm.radiosphere.ACTION_UPDATE_MEDIA";
    public static final String ACTION_STOP = "com.fhm.radiosphere.ACTION_STOP_MEDIA";
    public static final String ACTION_DISMISS = "com.fhm.radiosphere.ACTION_DISMISS_NOTIFICATION";
    public static final String BROADCAST_TOGGLE = "com.fhm.radiosphere.TOGGLE_PLAYBACK";
    // v1.4.x: AA dual-engine fix — JS asks the service to play natively when AA is connected,
    // so the WebView <audio> stops fighting ExoPlayer for audio focus.
    public static final String ACTION_PLAY_STATION = "com.fhm.radiosphere.ACTION_PLAY_STATION";

    // v1.4.x: SharedPreferences key holding ALL favorites (no AA filter) used by
    // the native steering-wheel Skip queue. KEY_FAVORITES keeps the AA-filtered list
    // used to build the browse tree.
    private static final String KEY_ALL_FAVORITES = "all_favorites_json";

    // v1.4.x: True while an Android Auto / Auto-like host is connected to the MediaBrowserService.
    // Used to (a) make AudioFocus transient losses non-pausing and (b) tell JS to release its <audio>.
    private static volatile boolean androidAutoConnected = false;

    // v1.3.5: True when playback is driven by the WebView/<audio> (mirror mode).
    // In that case, MediaSession callbacks must NOT touch ExoPlayer — they forward
    // commands to JS so the WebView audio is the single source of truth.
    private boolean mirrorMode = false;

    // v1.7.8: one logcat tag for every "who handles this command" decision in the car.
    private static final String AA_TAG = "RadioSphereAA";

    // v1.7.8: a station start is waiting for its address; a pause then cancels it, and the
    // next play must load the station again instead of resuming whatever was loaded before.
    private boolean startPending = false;
    private boolean reloadOnPlay = false;

    /** v1.7.8: read by RadioAutoPlugin.getCarState() so a page opened after the car still knows. */
    public static boolean isAndroidAutoConnected() {
        return androidAutoConnected;
    }

    /**
     * v1.7.8: a transport command goes to the page only while the phone drives the sound,
     * no car is connected and the page is alive. Mirrored by shouldForwardToPage in
     * src/lib/carPlayback.ts: change both together.
     */
    private boolean shouldForwardToJs(String command) {
        boolean pageAlive = RadioAutoPlugin.getActiveInstance() != null;
        boolean forward = mirrorMode && !androidAutoConnected && pageAlive;
        Log.d(AA_TAG, command + " -> " + (forward ? "forward" : "native")
            + " (mirror=" + mirrorMode + " car=" + androidAutoConnected + " page=" + pageAlive + ")");
        return forward;
    }

    /** v1.7.8: station the car resumes: current, else last played, else first recent, else first favorite. */
    private StationData resumeCandidate() {
        if (currentStation != null && currentStation.streamUrl != null && !currentStation.streamUrl.isEmpty()) {
            return currentStation;
        }
        StationData last = loadLastStation();
        if (last != null) return last;
        List<StationData> recents = loadStations(KEY_RECENTS);
        if (!recents.isEmpty()) return recents.get(0);
        List<StationData> favs = loadStations(KEY_FAVORITES);
        return favs.isEmpty() ? null : favs.get(0);
    }

    // Mirror mode artwork cache
    private Bitmap cachedMirrorArtwork;
    private String cachedMirrorLogoUrl = "";

    // Static instance for live favorites updates from Capacitor plugin
    private static RadioBrowserService activeInstance;

    // --- Song title sent by the station (shown in the notification, lock screen, Android Auto) ---
    // Cleaned "Artist - Title" of the station being played, or "" when unknown.
    private volatile String currentSongDisplay = "";
    // Off when the user switched the title off, or while listening in the past (TimeBack Machine).
    private static volatile boolean nowPlayingEnabled = true;
    // Reads the title on a short side connection while the WebView plays the audio (mirror mode).
    private IcyMetadataReader icyReader;
    private boolean lastMirrorPlaying = false;

    private static final String[] API_MIRRORS = {
        "https://de1.api.radio-browser.info",
        "https://fr1.api.radio-browser.info",
        "https://at1.api.radio-browser.info",
        "https://nl1.api.radio-browser.info"
    };

    private MediaSessionCompat mediaSession;
    private ExoPlayer player;
    private AudioManager audioManager;
    private AudioFocusRequest audioFocusRequest;
    // Browsing buffer (updated as user navigates browsable nodes — Top, Favorites, Recents).
    // NEVER used for skipToNext/Previous to avoid jumping into the wrong section.
    private List<StationData> currentStations = new ArrayList<>();
    private int currentIndex = -1;
    // Playback queue — only mutated when a station actually starts playing.
    // Priority: if the played station is in Favorites, the queue IS the favorites list.
    // Otherwise it falls back to the browsing list it was launched from.
    private List<StationData> playbackQueue = new ArrayList<>();
    private int playbackIndex = -1;
    private Handler handler = new Handler(Looper.getMainLooper());
    private Runnable bufferingTimeoutRunnable;
    private StationData currentStation;
    private boolean triedProtocolFallback = false;
    private final ExecutorService streamResolverExecutor = Executors.newSingleThreadExecutor();
    private final AtomicInteger playbackRequestSeq = new AtomicInteger(0);
    private BroadcastReceiver noisyReceiver;
    private boolean noisyReceiverRegistered = false;

    // v2.5.4: Auto-reconnect on transient stream errors (4G handover, pre-roll ad cuts, ...)
    private static final int MAX_RECONNECT_ATTEMPTS = 3;
    private static final long[] RECONNECT_BACKOFF_MS = { 1000L, 3000L, 6000L };
    private int reconnectAttempts = 0;
    private Runnable reconnectRunnable;

    private static class StationData {
        final String id;
        final String name;
        final String streamUrl;
        final String logo;
        final String country;
        final String tags;

        StationData(String id, String name, String streamUrl, String logo, String country, String tags) {
            this.id = id;
            this.name = name;
            this.streamUrl = streamUrl;
            this.logo = logo;
            this.country = country;
            this.tags = tags;
        }
    }

    // --- Static methods for live data sync from Capacitor plugin ---

    /**
     * Called by RadioAutoPlugin.syncFavorites() to notify the running service
     * that favorites have been updated. Triggers a browse tree refresh.
     */
    /**
     * Called by RadioAutoPlugin.setNowPlayingEnabled(): the app switches the reading of
     * song titles on or off.
     */
    public static void setNowPlayingEnabled(boolean enabled) {
        nowPlayingEnabled = enabled;
        final RadioBrowserService service = activeInstance;
        if (service == null) return;
        service.handler.post(() -> service.onNowPlayingEnabledChanged());
    }

    public static void updateFavorites(String json) {
        Log.d(TAG, "updateFavorites called, instance=" + (activeInstance != null));
        if (activeInstance != null) {
            activeInstance.notifyChildrenChanged(FAVORITES_ID);
        }
    }

    /**
     * v1.4.x: Push notification for the FULL favorites list (no AA filter), used by
     * the native Skip queue. No browse-tree refresh needed (the browse tree uses the
     * filtered list via updateFavorites()).
     */
    public static void updateAllFavorites(String json) {
        Log.d(TAG, "updateAllFavorites called, instance=" + (activeInstance != null));
        // No-op: native side reads SharedPreferences on demand via loadAllFavorites().
    }

    /**
     * Called by RadioAutoPlugin.syncRecents() to notify the running service
     * that recents have been updated. Triggers a browse tree refresh.
     */
    public static void updateRecents(String json) {
        Log.d(TAG, "updateRecents called, instance=" + (activeInstance != null));
        if (activeInstance != null) {
            activeInstance.notifyChildrenChanged(RECENTS_ID);
        }
    }

    /**
     * Called by RadioAutoPlugin.setDiscoveriesCountry() to refresh the
     * Discoveries node when the user changes the country preference.
     */
    public static void updateDiscoveries() {
        Log.d(TAG, "updateDiscoveries called, instance=" + (activeInstance != null));
        if (activeInstance != null) {
            activeInstance.notifyChildrenChanged(DISCOVERIES_ID);
        }
    }

    // --- AudioFocus ---

    // v1.4.2: When TRUE, the next AUDIOFOCUS_GAIN auto-resumes playback.
    // Set on TRANSIENT loss that caused a pause; cleared on any user-initiated pause/stop
    // or after we actually resume.
    private boolean resumeOnFocusGain = false;

    private final AudioManager.OnAudioFocusChangeListener audioFocusChangeListener = focusChange -> {
        Log.d(TAG, "audioFocusChange=" + focusChange + " androidAutoConnected=" + androidAutoConnected
            + " resumeOnFocusGain=" + resumeOnFocusGain);
        switch (focusChange) {
            case AudioManager.AUDIOFOCUS_LOSS:
                // Permanent loss — do not auto-resume.
                resumeOnFocusGain = false;
                player.pause();
                updatePlaybackState(PlaybackStateCompat.STATE_PAUSED);
                break;
            case AudioManager.AUDIOFOCUS_LOSS_TRANSIENT:
                // v1.4.x: AA emits a flurry of transient focus losses for navigation beeps
                // and assistant. Pausing on every one of them is what cuts the stream
                // immediately after start. Duck instead while AA is connected.
                if (androidAutoConnected) {
                    player.setVolume(0.2f);
                } else {
                    resumeOnFocusGain = true; // v1.4.2: auto-resume when focus returns
                    player.pause();
                    updatePlaybackState(PlaybackStateCompat.STATE_PAUSED);
                }
                break;
            case AudioManager.AUDIOFOCUS_GAIN:
                player.setVolume(1.0f);
                // v1.4.2: auto-resume after a TRANSIENT pause (assistant, call, notification).
                if (resumeOnFocusGain) {
                    resumeOnFocusGain = false;
                    player.setPlayWhenReady(true);
                    player.play();
                    updatePlaybackState(PlaybackStateCompat.STATE_PLAYING);
                    Log.d(TAG, "Auto-resumed after transient focus loss");
                }
                break;
            case AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK:
                player.setVolume(0.2f);
                break;
        }
    };

    private boolean requestAudioFocus() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            audioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                .setOnAudioFocusChangeListener(audioFocusChangeListener)
                .setWillPauseWhenDucked(true)
                .build();
            return audioManager.requestAudioFocus(audioFocusRequest) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
        } else {
            return audioManager.requestAudioFocus(audioFocusChangeListener,
                AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
        }
    }

    private void abandonAudioFocus() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && audioFocusRequest != null) {
            audioManager.abandonAudioFocusRequest(audioFocusRequest);
        } else {
            audioManager.abandonAudioFocus(audioFocusChangeListener);
        }
    }

    // --- Foreground Service (Android 14+ requirement) ---

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                AUTO_CHANNEL_ID, "Radio Sphere Playback", NotificationManager.IMPORTANCE_LOW);
            channel.setShowBadge(false);
            channel.setDescription("Notification pour la lecture Radio Sphere");
            channel.enableVibration(false);
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.createNotificationChannel(channel);
        }
    }

    private void startAsForeground(String stationName, boolean isPlaying) {
        Notification notification = buildUnifiedNotification(stationName, isPlaying, null);

        if (!foregroundStarted) {
            if (Build.VERSION.SDK_INT >= 34) {
                startForeground(AUTO_NOTIFICATION_ID, notification,
                    android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            } else {
                startForeground(AUTO_NOTIFICATION_ID, notification);
            }
            foregroundStarted = true;
            Log.d(TAG, "Started foreground service for playback");
        } else {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(AUTO_NOTIFICATION_ID, notification);
        }
        RadioWidgetProvider.updateWidget(this, stationName, isPlaying, null);
    }

    /**
     * Unified notification builder used by both Android Auto mode and mirror mode.
     */
    private Notification buildUnifiedNotification(String stationName, boolean isPlaying, Bitmap artwork) {
        Intent openIntent = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent contentIntent = PendingIntent.getActivity(this, 0,
            openIntent != null ? openIntent : new Intent(),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Intent toggleIntent = new Intent(BROADCAST_TOGGLE);
        toggleIntent.setPackage(getPackageName());
        PendingIntent togglePendingIntent = PendingIntent.getBroadcast(this, 0,
            toggleIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        // v1.3.5: deleteIntent fires when user swipes the notification away.
        // We route to a service action so we can stop playback AND notify JS to exit.
        Intent dismissIntent = new Intent(this, RadioBrowserService.class);
        dismissIntent.setAction(ACTION_DISMISS);
        PendingIntent dismissPendingIntent = PendingIntent.getService(this, 0,
            dismissIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        int toggleIcon = isPlaying ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play;
        String toggleLabel = isPlaying ? "Pause" : "Play";

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, AUTO_CHANNEL_ID)
            .setContentTitle(sessionTitle(stationName))
            .setContentText(sessionArtist(stationName))
            .setSubText("Live")
            .setSmallIcon(getApplicationInfo().icon)
            .setContentIntent(contentIntent)
            .setDeleteIntent(dismissPendingIntent)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            // v1.3.5: Always dismissable. Foreground service stays alive on swipe;
            // we react to the deleteIntent ourselves (stop service + close app).
            .setOngoing(false)
            .setShowWhen(false)
            .addAction(toggleIcon, toggleLabel, togglePendingIntent)
            .setStyle(new MediaStyle()
                .setMediaSession(mediaSession.getSessionToken())
                .setShowActionsInCompactView(0));

        if (artwork != null) {
            builder.setLargeIcon(artwork);
        } else {
            Bitmap fallback = BitmapFactory.decodeResource(getResources(), R.drawable.station_placeholder);
            if (fallback != null) {
                builder.setLargeIcon(fallback);
            }
        }

        return builder.build();
    }

    // --- Lifecycle ---

    @Override
    public void onCreate() {
        super.onCreate();
        activeInstance = this;
        createNotificationChannel();
        audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        // v2.5.4: Build ExoPlayer with native AudioBecomingNoisy + AudioFocus handling,
        // and a relaxed LoadControl tolerant to radio stream jitter (4G handover, pre-roll ads).
        AudioAttributes audioAttrs = new AudioAttributes.Builder()
            .setUsage(C.USAGE_MEDIA)
            .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
            .build();
        LoadControl loadControl = new DefaultLoadControl.Builder()
            .setBufferDurationsMs(
                15000,  // minBufferMs
                50000,  // maxBufferMs
                2500,   // bufferForPlaybackMs
                5000    // bufferForPlaybackAfterRebufferMs
            )
            .build();
        player = new ExoPlayer.Builder(this)
            .setLoadControl(loadControl)
            // v1.4.2: handleAudioFocus = FALSE — our custom OnAudioFocusChangeListener
            // is the sole owner of focus decisions (ducking on AA, resumeOnFocusGain, etc.).
            // Letting ExoPlayer auto-manage focus short-circuits the listener and forces a
            // hard pause on every transient loss, which cuts the stream immediately on AA.
            .setAudioAttributes(audioAttrs, false)        // handleAudioFocus = false
            .setHandleAudioBecomingNoisy(true)             // pause on BT/headset/vehicle disconnect
            .build();
        player.addListener(playerListener);
        icyReader = new IcyMetadataReader((streamUrl, rawTitle) -> onRawSongTitle(streamUrl, rawTitle));

        mediaSession = new MediaSessionCompat(this, "RadioSphereSession");
        mediaSession.setFlags(
            MediaSessionCompat.FLAG_HANDLES_MEDIA_BUTTONS |
            MediaSessionCompat.FLAG_HANDLES_TRANSPORT_CONTROLS
        );
        mediaSession.setCallback(mediaSessionCallback);
        mediaSession.setActive(true);
        setSessionToken(mediaSession.getSessionToken());
        updatePlaybackState(PlaybackStateCompat.STATE_NONE);

        // v1.4.3: Restore last station metadata so AA cold boot shows the right station
        // AND currentStation is pre-populated for the first onPlay().
        StationData last = loadLastStation();
        if (last != null) {
            currentStation = last;
            Uri art = (last.logo != null && !last.logo.isEmpty())
                ? Uri.parse(last.logo.replace("http://", "https://"))
                : Uri.parse("android.resource://" + getPackageName() + "/drawable/station_placeholder");
            MediaMetadataCompat md = new MediaMetadataCompat.Builder()
                .putString(MediaMetadataCompat.METADATA_KEY_MEDIA_ID, last.id)
                .putString(MediaMetadataCompat.METADATA_KEY_TITLE, last.name)
                .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, "Radio Sphere")
                .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, "Live")
                .putString(MediaMetadataCompat.METADATA_KEY_DISPLAY_ICON_URI, art.toString())
                .putString(MediaMetadataCompat.METADATA_KEY_ART_URI, art.toString())
                .putString(MediaMetadataCompat.METADATA_KEY_ALBUM_ART_URI, art.toString())
                .putLong(MediaMetadataCompat.METADATA_KEY_DURATION, -1)
                .build();
            mediaSession.setMetadata(md);
            updatePlaybackState(PlaybackStateCompat.STATE_PAUSED);
            Log.d(TAG, "onCreate: restored last station = " + last.name);
        }
        // v1.7.8: steering-wheel next/previous work from the first screen.
        seedPlaybackQueueFromFavorites(last);

        // Register AUDIO_BECOMING_NOISY receiver (vehicle/BT disconnect → silence)
        noisyReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (AudioManager.ACTION_AUDIO_BECOMING_NOISY.equals(intent.getAction())) {
                    Log.d(TAG, "AUDIO_BECOMING_NOISY: vehicle/BT disconnected, pausing ExoPlayer");
                    player.pause();
                    updatePlaybackState(PlaybackStateCompat.STATE_PAUSED);
                    updateMirrorSessionAndNotification(
                        currentStation != null ? currentStation.name : "Radio Sphere",
                        false, cachedMirrorArtwork);
                    notifyJsVehicleDisconnected();
                    if (androidAutoConnected) {
                        androidAutoConnected = false;
                        notifyJsAndroidAutoConnection(false);
                    }
                }
            }
        };
        IntentFilter noisyFilter = new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY);
        registerReceiver(noisyReceiver, noisyFilter);
        noisyReceiverRegistered = true;
    }

    // --- Mirror Mode: onStartCommand (replaces MediaPlaybackService) ---

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) return START_NOT_STICKY;

        String action = intent.getAction();
        if (ACTION_STOP.equals(action)) {
            RadioWidgetProvider.updateWidget(this,
                currentStation != null ? currentStation.name : "Radio Sphere", false, cachedMirrorArtwork);
            if (foregroundStarted) {
                stopForeground(true);
                foregroundStarted = false;
            }
            return START_NOT_STICKY;
        }

        // v1.3.5: User swiped the notification away → notify JS to exit, then stop service.
        if (ACTION_DISMISS.equals(action)) {
            Log.d(TAG, "ACTION_DISMISS: notification swiped away, requesting app exit");
            notifyJsCommand("dismiss");
            try {
                if (player != null) { player.pause(); player.stop(); }
            } catch (Exception ignored) {}
            abandonAudioFocus();
            if (foregroundStarted) {
                stopForeground(true);
                foregroundStarted = false;
            }
            stopSelf();
            return START_NOT_STICKY;
        }

        // v1.4.x: JS asks the service to play a station natively (AA is connected).
        // This bypasses mirror mode entirely so ExoPlayer is the single audio source.
        if (ACTION_PLAY_STATION.equals(action)) {
            String name = intent.getStringExtra("station_name");
            String logo = intent.getStringExtra("station_logo");
            String stationId = intent.getStringExtra("station_id");
            String streamUrl = intent.getStringExtra("stream_url");
            String country = intent.getStringExtra("station_country");
            String tags = intent.getStringExtra("station_tags");
            if (name == null) name = "Radio Sphere";
            if (logo == null) logo = "";
            if (stationId == null) stationId = "";
            if (streamUrl == null) streamUrl = "";
            if (country == null) country = "";
            if (tags == null) tags = "";
            if (streamUrl.isEmpty()) {
                Log.w(TAG, "ACTION_PLAY_STATION: missing stream_url, ignoring");
                return START_NOT_STICKY;
            }
            mirrorMode = false;
            StationData station = new StationData(stationId, name, streamUrl, logo, country, tags);
            playStation(station);
            return START_NOT_STICKY;
        }

        // Any ACTION_UPDATE coming from the JS layer marks us as in mirror mode
        // (so MediaSession callbacks know to forward commands instead of touching ExoPlayer).
        // v1.4.x: BUT — when AA is connected, the JS layer must have released its <audio>
        // and ExoPlayer is the truth. Ignore ACTION_UPDATE entirely in that case to avoid
        // flipping back to mirror mode (which would silence the native playback).
        if (ACTION_UPDATE.equals(action)) {
            if (androidAutoConnected) {
                Log.d(TAG, "ACTION_UPDATE ignored: androidAutoConnected=true (native is the source of truth)");
                return START_NOT_STICKY;
            }
            mirrorMode = true;
        }

        if (ACTION_UPDATE.equals(action)) {
            String name = intent.getStringExtra("station_name");
            String logo = intent.getStringExtra("station_logo");
            String stationId = intent.getStringExtra("station_id");
            String streamUrl = intent.getStringExtra("stream_url");
            String country = intent.getStringExtra("station_country");
            String tags = intent.getStringExtra("station_tags");
            boolean isPlaying = intent.getBooleanExtra("is_playing", false);

            if (name == null) name = "Radio Sphere";
            if (logo == null) logo = "";
            if (stationId == null) stationId = "";
            if (streamUrl == null) streamUrl = "";
            if (country == null) country = "";
            if (tags == null) tags = "";

            // Song title: it belongs to one station and to the moment it was read.
            String previousStream = currentStation != null ? currentStation.streamUrl : "";
            if (!isPlaying || !streamUrl.equals(previousStream)) {
                currentSongDisplay = "";
            }
            lastMirrorPlaying = isPlaying;
            if (icyReader != null) {
                if (isPlaying && nowPlayingEnabled && !streamUrl.isEmpty()) {
                    icyReader.start(streamUrl);
                } else {
                    icyReader.stop();
                }
            }

            // v1.3.4: Build a lightweight currentStation from the mirror payload so that
            // seedPlaybackQueueFromFavorites() can match against the saved Favorites list.
            if (!stationId.isEmpty()) {
                currentStation = new StationData(stationId, name, streamUrl, logo, country, tags);
                // v1.7.8: a station listened to on the phone is the one the car offers next.
                if (isPlaying && !streamUrl.isEmpty()) {
                    saveLastStation(currentStation);
                }
            }
            // v1.3.4: Re-seed the playback queue from Favorites at every mirror update.
            // This guarantees that Next/Previous on steering wheel navigate inside Favorites
            // from the moment the vehicle starts the app — not into a stale browsing list.
            seedPlaybackQueueFromFavorites(currentStation);

            final String finalLogo = logo;
            final String finalName = name;
            final boolean finalIsPlaying = isPlaying;

            if (!logo.isEmpty() && !logo.equals(cachedMirrorLogoUrl)) {
                cachedMirrorLogoUrl = logo;
                new Thread(() -> {
                    cachedMirrorArtwork = downloadBitmap(finalLogo);
                    updateMirrorSessionAndNotification(finalName, finalIsPlaying, cachedMirrorArtwork);
                }).start();
            } else if (logo.isEmpty()) {
                cachedMirrorLogoUrl = "";
                cachedMirrorArtwork = null;
            }

            updateMirrorSessionAndNotification(name, isPlaying, cachedMirrorArtwork);
        }

        return START_NOT_STICKY;
    }

    // --- Song title helpers ---

    /** First line of the notification / lock screen: the song when known, else the station. */
    private String sessionTitle(String stationName) {
        String song = currentSongDisplay;
        if (song != null && !song.isEmpty()) return song;
        return stationName != null ? stationName : "Radio Sphere";
    }

    /** Second line: the station when a song is shown, else the app name (as before). */
    private String sessionArtist(String stationName) {
        String song = currentSongDisplay;
        if (song != null && !song.isEmpty() && stationName != null) return stationName;
        return "Radio Sphere";
    }

    /** A raw title arrived (side connection in mirror mode, ExoPlayer in native mode). */
    private void onRawSongTitle(final String streamUrl, final String rawTitle) {
        handler.post(() -> {
            if (!nowPlayingEnabled || currentStation == null) return;
            if (streamUrl == null || !streamUrl.equals(currentStation.streamUrl)) return;
            notifyJsNowPlaying(rawTitle != null ? rawTitle : "");
            String display = SongTitleCleaner.clean(rawTitle, currentStation.name);
            if (!display.equals(currentSongDisplay)) {
                currentSongDisplay = display;
                refreshSongOnSession();
            }
        });
    }

    /** Re-publishes the metadata and the notification with the current song (or without it). */
    private void refreshSongOnSession() {
        if (currentStation == null || mediaSession == null) return;
        try {
            if (mirrorMode) {
                updateMirrorSessionAndNotification(currentStation.name, lastMirrorPlaying, cachedMirrorArtwork);
                return;
            }
            MediaMetadataCompat current = mediaSession.getController().getMetadata();
            MediaMetadataCompat.Builder builder = current != null
                ? new MediaMetadataCompat.Builder(current)
                : new MediaMetadataCompat.Builder();
            builder.putString(MediaMetadataCompat.METADATA_KEY_TITLE, sessionTitle(currentStation.name));
            builder.putString(MediaMetadataCompat.METADATA_KEY_ARTIST, sessionArtist(currentStation.name));
            mediaSession.setMetadata(builder.build());
            if (foregroundStarted) {
                startAsForeground(currentStation.name, player != null && player.isPlaying());
            }
        } catch (Exception e) {
            Log.w(TAG, "refreshSongOnSession failed", e);
        }
    }

    private void onNowPlayingEnabledChanged() {
        if (!nowPlayingEnabled) {
            if (icyReader != null) icyReader.stop();
            if (currentSongDisplay != null && !currentSongDisplay.isEmpty()) {
                currentSongDisplay = "";
                refreshSongOnSession();
            }
        } else if (mirrorMode && lastMirrorPlaying && currentStation != null && icyReader != null) {
            icyReader.start(currentStation.streamUrl);
        }
    }

    private void notifyJsNowPlaying(String rawTitle) {
        RadioAutoPlugin plugin = RadioAutoPlugin.getActiveInstance();
        if (plugin == null || currentStation == null) return;
        com.getcapacitor.JSObject data = new com.getcapacitor.JSObject();
        data.put("raw", rawTitle);
        data.put("stationId", currentStation.id != null ? currentStation.id : "");
        data.put("streamUrl", currentStation.streamUrl != null ? currentStation.streamUrl : "");
        plugin.notifyListenersExternal("nowPlaying", data);
    }

    private void updateMirrorSessionAndNotification(String name, boolean isPlaying, Bitmap artwork) {
        MediaMetadataCompat.Builder metaBuilder = new MediaMetadataCompat.Builder()
            .putString(MediaMetadataCompat.METADATA_KEY_TITLE, sessionTitle(name))
            .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, sessionArtist(name))
            .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, "Live")
            .putLong(MediaMetadataCompat.METADATA_KEY_DURATION, -1);
        if (artwork != null) {
            metaBuilder.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, artwork);
            metaBuilder.putBitmap(MediaMetadataCompat.METADATA_KEY_ART, artwork);
        } else {
            Bitmap fallback = BitmapFactory.decodeResource(getResources(), R.drawable.station_placeholder);
            if (fallback != null) {
                metaBuilder.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, fallback);
                metaBuilder.putBitmap(MediaMetadataCompat.METADATA_KEY_ART, fallback);
            }
        }
        mediaSession.setMetadata(metaBuilder.build());

        int state = isPlaying ? PlaybackStateCompat.STATE_PLAYING : PlaybackStateCompat.STATE_PAUSED;
        // v1.3.4: Expose SKIP_TO_NEXT/PREVIOUS in mirror mode too, so the steering wheel
        // controls remain functional during the WebView-driven playback at vehicle startup.
        long actions = PlaybackStateCompat.ACTION_PLAY
            | PlaybackStateCompat.ACTION_PAUSE
            | PlaybackStateCompat.ACTION_STOP
            | PlaybackStateCompat.ACTION_PLAY_PAUSE
            | PlaybackStateCompat.ACTION_SKIP_TO_NEXT
            | PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS;
        mediaSession.setPlaybackState(new PlaybackStateCompat.Builder()
            .setActions(actions)
            .setState(state, PlaybackStateCompat.PLAYBACK_POSITION_UNKNOWN, 1.0f)
            .build());

        Notification notification = buildUnifiedNotification(name, isPlaying, artwork);
        if (!foregroundStarted) {
            if (Build.VERSION.SDK_INT >= 34) {
                startForeground(AUTO_NOTIFICATION_ID, notification,
                    android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            } else {
                startForeground(AUTO_NOTIFICATION_ID, notification);
            }
            foregroundStarted = true;
        } else {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(AUTO_NOTIFICATION_ID, notification);
        }
        RadioWidgetProvider.updateWidget(this, name, isPlaying, artwork);
    }

    /**
     * v2.5.4: Memory-safe artwork loading (Play Console "bitmap optimization" advice).
     * - Hard cap on downloaded bytes (2 MB) to avoid OOM on oversized favicons.
     * - Two-pass decode with inSampleSize so the bitmap never exceeds ~512 px.
     * - RGB_565-friendly LruCache (4 MB) keyed by URL to avoid re-download/re-decode.
     */
    private static final int ARTWORK_TARGET_PX = 512;
    private static final int ARTWORK_MAX_BYTES = 2 * 1024 * 1024;

    private static final android.util.LruCache<String, Bitmap> artworkCache =
        new android.util.LruCache<String, Bitmap>(4 * 1024 * 1024) {
            @Override
            protected int sizeOf(String key, Bitmap value) {
                return value.getByteCount();
            }
        };

    @Nullable
    private Bitmap downloadBitmap(String urlStr) {
        if (urlStr == null || urlStr.isEmpty()) return null;

        Bitmap cached = artworkCache.get(urlStr);
        if (cached != null && !cached.isRecycled()) return cached;

        HttpURLConnection conn = null;
        try {
            String safeUrl = urlStr.replace("http://", "https://");
            conn = (HttpURLConnection) new URL(safeUrl).openConnection();
            conn.setConnectTimeout(5000);
            conn.setReadTimeout(5000);
            conn.setInstanceFollowRedirects(true);

            int declaredLength = conn.getContentLength();
            if (declaredLength > ARTWORK_MAX_BYTES) {
                Log.w(TAG, "Artwork too large (" + declaredLength + " bytes), skipped: " + safeUrl);
                return null;
            }

            byte[] data;
            InputStream in = conn.getInputStream();
            try {
                java.io.ByteArrayOutputStream buffer = new java.io.ByteArrayOutputStream(
                    declaredLength > 0 ? declaredLength : 16 * 1024);
                byte[] chunk = new byte[8 * 1024];
                int read;
                int total = 0;
                while ((read = in.read(chunk)) != -1) {
                    total += read;
                    if (total > ARTWORK_MAX_BYTES) {
                        Log.w(TAG, "Artwork stream exceeded cap, aborted: " + safeUrl);
                        return null;
                    }
                    buffer.write(chunk, 0, read);
                }
                data = buffer.toByteArray();
            } finally {
                try { in.close(); } catch (Exception ignored) {}
            }

            if (data.length == 0) return null;

            // Pass 1: read dimensions only (no pixel allocation).
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(data, 0, data.length, bounds);
            if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null;

            // Pass 2: decode subsampled.
            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inSampleSize = computeInSampleSize(bounds.outWidth, bounds.outHeight, ARTWORK_TARGET_PX);
            opts.inPreferredConfig = Bitmap.Config.RGB_565;
            Bitmap bmp = BitmapFactory.decodeByteArray(data, 0, data.length, opts);

            if (bmp != null) artworkCache.put(urlStr, bmp);
            return bmp;
        } catch (OutOfMemoryError oom) {
            Log.w(TAG, "OOM while decoding artwork, cache cleared");
            artworkCache.evictAll();
            return null;
        } catch (Exception e) {
            return null;
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private static int computeInSampleSize(int width, int height, int targetPx) {
        int sampleSize = 1;
        int largest = Math.max(width, height);
        while (largest / (sampleSize * 2) >= targetPx) {
            sampleSize *= 2;
        }
        return sampleSize;
    }

    /**
     * v2.5.3: Notify the JS/React layer that the vehicle audio route disconnected.
     * Sends current station metadata + isPlaying:false so React can sync state.
     */
    private void notifyJsVehicleDisconnected() {
        RadioAutoPlugin plugin = RadioAutoPlugin.getActiveInstance();
        if (plugin == null) {
            Log.w(TAG, "notifyJsVehicleDisconnected: no active plugin instance");
            return;
        }
        com.getcapacitor.JSObject data = new com.getcapacitor.JSObject();
        if (currentStation != null) {
            data.put("stationId", currentStation.id);
            data.put("name", currentStation.name);
            data.put("logo", currentStation.logo != null ? currentStation.logo : "");
            data.put("streamUrl", currentStation.streamUrl);
            data.put("tags", currentStation.tags != null ? currentStation.tags : "");
            data.put("country", currentStation.country != null ? currentStation.country : "");
        }
        data.put("isPlaying", false);
        plugin.notifyListenersExternal("vehicleDisconnected", data);
        Log.d(TAG, "vehicleDisconnected event sent to JS");
    }

    /**
     * v1.3.5: Forward a media-control command issued from the system notification
     * (lock screen / shade / steering wheel) to the JS layer so the WebView audio
     * stays the single source of truth in mirror mode.
     * Commands: "play" | "pause" | "next" | "previous" | "dismiss".
     */
    private void notifyJsCommand(String command) {
        RadioAutoPlugin plugin = RadioAutoPlugin.getActiveInstance();
        if (plugin == null) {
            Log.w(TAG, "notifyJsCommand(" + command + "): no active plugin instance");
            return;
        }
        com.getcapacitor.JSObject data = new com.getcapacitor.JSObject();
        data.put("command", command);
        plugin.notifyListenersExternal("mediaCommand", data);
        Log.d(TAG, "mediaCommand sent to JS: " + command);
    }

    /**
     * v1.4.x: Emit the AA connection state to JS so PlayerContext can release its
     * WebView <audio> (and optionally delegate the running station back to ExoPlayer).
     */
    private void notifyJsAndroidAutoConnection(boolean connected) {
        RadioAutoPlugin plugin = RadioAutoPlugin.getActiveInstance();
        if (plugin == null) {
            Log.w(TAG, "notifyJsAndroidAutoConnection(" + connected + "): no active plugin instance");
            return;
        }
        com.getcapacitor.JSObject data = new com.getcapacitor.JSObject();
        data.put("connected", connected);
        plugin.notifyListenersExternal("androidAutoConnection", data);
        Log.d(TAG, "androidAutoConnection event sent to JS: " + connected);
    }

    private static boolean isAndroidAutoClient(String pkg) {
        if (pkg == null) return false;
        return pkg.startsWith("com.google.android.projection.gearhead")
            || pkg.startsWith("com.google.android.googlequicksearchbox")
            || pkg.startsWith("com.google.android.carassistant")
            || pkg.startsWith("com.google.android.embedded.projection")
            || pkg.startsWith("com.android.car")
            || pkg.contains("automotive");
    }

    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        if (level >= android.content.ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW) {
            // Drop only reusable entries. The current notification/session/widget
            // may still own a bitmap: never recycle it or interrupt playback.
            artworkCache.evictAll();
        }
    }

    @Override
    public void onLowMemory() {
        super.onLowMemory();
        artworkCache.evictAll();
    }

    @Override
    public void onDestroy() {
        RadioWidgetProvider.updateWidget(this,
            currentStation != null ? currentStation.name : "Radio Sphere", false, cachedMirrorArtwork);
        activeInstance = null;
        if (androidAutoConnected) {
            androidAutoConnected = false;
            notifyJsAndroidAutoConnection(false);
        }
        // Unregister noisy receiver
        if (noisyReceiverRegistered && noisyReceiver != null) {
            try { unregisterReceiver(noisyReceiver); } catch (Exception ignored) {}
            noisyReceiverRegistered = false;
        }
        cancelBufferingTimeout();
        if (icyReader != null) icyReader.stop();
        playbackRequestSeq.incrementAndGet();
        streamResolverExecutor.shutdownNow();
        handler.removeCallbacksAndMessages(null);
        abandonAudioFocus();
        if (foregroundStarted) {
            stopForeground(true);
            foregroundStarted = false;
        }
        player.release();
        mediaSession.release();
        super.onDestroy();
    }

    // --- Browse Tree ---

    @Nullable
    @Override
    public BrowserRoot onGetRoot(@NonNull String clientPackageName, int clientUid, @Nullable Bundle rootHints) {
        Log.d(TAG, "onGetRoot called by: " + clientPackageName);
        if (isAndroidAutoClient(clientPackageName)) {
            // v1.7.8: the car drives from its connection on, even if the phone page was driving.
            if (mirrorMode) {
                Log.d(AA_TAG, "car connected -> leaving mirror mode");
                mirrorMode = false;
            }
            if (!androidAutoConnected) {
                androidAutoConnected = true;
                Log.d(TAG, "Android Auto host detected -> releasing WebView audio");
                notifyJsAndroidAutoConnection(true);
            }
        }
        return new BrowserRoot(ROOT_ID, null);
    }

    @Override
    public void onLoadChildren(@NonNull String parentId, @NonNull Result<List<MediaBrowserCompat.MediaItem>> result) {
        Log.d(TAG, "onLoadChildren: " + parentId);
        switch (parentId) {
            case ROOT_ID: {
                List<MediaBrowserCompat.MediaItem> items = new ArrayList<>();
                // v1.3.2: New order Favoris -> Récents -> Découvertes (Top Stations removed).
                items.add(buildBrowsableItem(FAVORITES_ID, "Mes Favoris", "Vos stations pr\u00e9f\u00e9r\u00e9es"));
                items.add(buildBrowsableItem(RECENTS_ID, "R\u00e9cents", "Derni\u00e8res stations \u00e9cout\u00e9es"));
                items.add(buildBrowsableItem(DISCOVERIES_ID, "D\u00e9couvertes", "10 stations populaires \u00e0 d\u00e9couvrir"));
                result.sendResult(items);
                break;
            }
            case FAVORITES_ID: {
                List<StationData> stations = loadStations(KEY_FAVORITES);
                stations.sort((a, b) -> a.name.compareToIgnoreCase(b.name));
                currentStations = stations;
                if (stations.isEmpty()) {
                    List<MediaBrowserCompat.MediaItem> empty = new ArrayList<>();
                    empty.add(buildInfoItem("Aucun favori", "Ajoutez des favoris depuis l'app"));
                    result.sendResult(empty);
                } else {
                    result.sendResult(toMediaItems(stations));
                }
                break;
            }
            case RECENTS_ID: {
                List<StationData> stations = loadStations(KEY_RECENTS);
                currentStations = stations;
                if (stations.isEmpty()) {
                    List<MediaBrowserCompat.MediaItem> empty = new ArrayList<>();
                    empty.add(buildInfoItem("Aucune station récente", "Écoutez une station pour la voir ici"));
                    result.sendResult(empty);
                } else {
                    result.sendResult(toMediaItems(stations));
                }
                break;
            }
            case DISCOVERIES_ID: {
                result.detach();
                new Thread(() -> {
                    String country = getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                        .getString(KEY_DISCOVERIES_COUNTRY, "");
                    List<StationData> stations = fetchDiscoveries(country, DISCOVERIES_LIMIT);
                    currentStations = stations;
                    if (stations.isEmpty()) {
                        List<MediaBrowserCompat.MediaItem> empty = new ArrayList<>();
                        empty.add(buildInfoItem("Aucune d\u00e9couverte", "R\u00e9essayez plus tard"));
                        result.sendResult(empty);
                    } else {
                        result.sendResult(toMediaItems(stations));
                    }
                }).start();
                break;
            }
            default: {
                result.sendResult(new ArrayList<>());
                break;
            }
        }
    }

    // --- Voice Search ---

    @Override
    public void onSearch(@NonNull String query, Bundle extras, @NonNull Result<List<MediaBrowserCompat.MediaItem>> result) {
        result.detach();
        new Thread(() -> {
            List<StationData> stations = searchStations(query, 25);
            currentStations = stations;
            result.sendResult(toMediaItems(stations));
        }).start();
    }

    // --- MediaSession Callbacks ---

    private final MediaSessionCompat.Callback mediaSessionCallback = new MediaSessionCompat.Callback() {
        @Override
        public void onPlayFromMediaId(String mediaId, Bundle extras) {
            if (mediaId == null) return;
            Log.d(TAG, "onPlayFromMediaId: " + mediaId);
            // v1.3.5: Android Auto / Auto-like clients drive playback natively → leave mirror mode.
            mirrorMode = false;
            // v1.4.x: Defensively tell the WebView to release its <audio> in case the
            // androidAutoConnection event was missed (cold start, listener not yet wired).
            notifyJsCommand("pause");

            // Strip "station:" prefix if present
            String stationId = mediaId.startsWith(STATION_PREFIX) ? mediaId.substring(STATION_PREFIX.length()) : mediaId;

            // 1. Search in currentStations
            for (int i = 0; i < currentStations.size(); i++) {
                if (currentStations.get(i).id.equals(stationId)) {
                    currentIndex = i;
                    playStation(currentStations.get(i));
                    return;
                }
            }

            // 2. Fallback: search in favorites
            List<StationData> favorites = loadAllFavorites();
            for (int i = 0; i < favorites.size(); i++) {
                if (favorites.get(i).id.equals(stationId)) {
                    currentStations = favorites;
                    currentIndex = i;
                    playStation(favorites.get(i));
                    return;
                }
            }

            // 3. Fallback: search in recents
            List<StationData> recents = loadStations(KEY_RECENTS);
            for (int i = 0; i < recents.size(); i++) {
                if (recents.get(i).id.equals(stationId)) {
                    currentStations = recents;
                    currentIndex = i;
                    playStation(recents.get(i));
                    return;
                }
            }

            // 4. Last resort: fetch station by UUID from API
            Log.d(TAG, "Station not found locally, fetching from API: " + stationId);
            new Thread(() -> {
                StationData station = fetchStationByUuid(stationId);
                if (station != null) {
                    handler.post(() -> {
                        currentStations = new ArrayList<>();
                        currentStations.add(station);
                        currentIndex = 0;
                        playStation(station);
                    });
                } else {
                    Log.w(TAG, "Station not found anywhere: " + stationId);
                }
            }).start();
        }

        @Override
        public void onPrepare() {
            // MA-1 compliance: Do NOT auto-play. Only restore metadata and set state to PAUSED.
            // Some head units call onPrepare() automatically on connection.
            if (currentStation != null) {
                Uri artworkUri;
                if (currentStation.logo != null && !currentStation.logo.isEmpty()) {
                    artworkUri = Uri.parse(currentStation.logo.replace("http://", "https://"));
                } else {
                    artworkUri = Uri.parse("android.resource://" + getPackageName() + "/drawable/station_placeholder");
                }
                MediaMetadataCompat metadata = new MediaMetadataCompat.Builder()
                    .putString(MediaMetadataCompat.METADATA_KEY_MEDIA_ID, currentStation.id)
                    .putString(MediaMetadataCompat.METADATA_KEY_TITLE, currentStation.name)
                    .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, "Radio Sphere")
                    .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, "Live")
                    .putString(MediaMetadataCompat.METADATA_KEY_ART_URI, artworkUri.toString())
                    .putLong(MediaMetadataCompat.METADATA_KEY_DURATION, -1)
                    .build();
                mediaSession.setMetadata(metadata);
                startAsForeground(currentStation.name, false);
            }
            updatePlaybackState(PlaybackStateCompat.STATE_PAUSED);
        }

        @Override
        public void onPlay() {
            if (shouldForwardToJs("play")) {
                notifyJsCommand("play");
                return;
            }
            resumeOnFocusGain = false;
            // v1.7.8: nothing loaded (car start, pause during loading, error) -> really start
            // the station instead of announcing "playing" with an empty player.
            boolean nothingLoaded = reloadOnPlay || player.getMediaItemCount() == 0
                || player.getPlaybackState() == Player.STATE_IDLE;
            if (nothingLoaded) {
                StationData target = resumeCandidate();
                if (target == null) {
                    Log.w(AA_TAG, "play: no station to resume");
                    updatePlaybackState(PlaybackStateCompat.STATE_PAUSED);
                    return;
                }
                Log.d(AA_TAG, "play: loading " + target.name);
                mirrorMode = false;
                playStation(target);
                return;
            }
            String name = currentStation != null ? currentStation.name : "Radio Sphere";
            if (!requestAudioFocus()) {
                Log.w(AA_TAG, "play: audio focus refused");
                updatePlaybackState(PlaybackStateCompat.STATE_PAUSED);
                startAsForeground(name, false);
                return;
            }
            Log.d(AA_TAG, "play: resuming loaded stream");
            startAsForeground(name, true);
            player.setVolume(1.0f);
            player.play();
            // The listener publishes PLAYING once sound really comes out.
            if (!player.isPlaying()) {
                updatePlaybackState(PlaybackStateCompat.STATE_BUFFERING);
            }
        }

        @Override
        public void onPause() {
            if (shouldForwardToJs("pause")) {
                notifyJsCommand("pause");
                return;
            }
            // v1.7.8: a pause during loading also cancels the pending start and retries.
            if (startPending) { startPending = false; reloadOnPlay = true; }
            playbackRequestSeq.incrementAndGet();
            cancelReconnect();
            cancelBufferingTimeout();
            resumeOnFocusGain = false;
            player.pause();
            updatePlaybackState(PlaybackStateCompat.STATE_PAUSED);
            if (currentStation != null) {
                startAsForeground(currentStation.name, false);
            }
        }

        @Override
        public void onStop() {
            if (shouldForwardToJs("stop")) {
                notifyJsCommand("pause");
                return;
            }
            if (startPending) { startPending = false; reloadOnPlay = true; }
            playbackRequestSeq.incrementAndGet();
            cancelReconnect();
            cancelBufferingTimeout();
            resumeOnFocusGain = false;
            player.stop();
            abandonAudioFocus();
            updatePlaybackState(PlaybackStateCompat.STATE_STOPPED);
            if (foregroundStarted) {
                stopForeground(false);
                foregroundStarted = false;
            }
        }

        @Override
        public void onSkipToNext() {
            if (shouldForwardToJs("next")) {
                notifyJsCommand("next");
                return;
            }
            // v1.3.4: Defensive seed — if queue is empty/stale (e.g. mirror mode at vehicle
            // startup never went through playStation), align it to Favorites first.
            if (playbackQueue.isEmpty()) {
                seedPlaybackQueueFromFavorites(currentStation);
            }
            if (playbackQueue.isEmpty()) {
                Log.w(AA_TAG, "next: nothing to browse");
                return;
            }
            mirrorMode = false;
            playbackIndex = playbackIndex < 0 ? 0 : (playbackIndex + 1) % playbackQueue.size();
            Log.d(TAG, "skipToNext -> index " + playbackIndex + "/" + playbackQueue.size());
            playStation(playbackQueue.get(playbackIndex));
        }

        @Override
        public void onSkipToPrevious() {
            if (shouldForwardToJs("previous")) {
                notifyJsCommand("previous");
                return;
            }
            if (playbackQueue.isEmpty()) {
                seedPlaybackQueueFromFavorites(currentStation);
            }
            if (playbackQueue.isEmpty()) {
                Log.w(AA_TAG, "previous: nothing to browse");
                return;
            }
            mirrorMode = false;
            playbackIndex = playbackIndex <= 0 ? playbackQueue.size() - 1 : playbackIndex - 1;
            Log.d(TAG, "skipToPrevious -> index " + playbackIndex + "/" + playbackQueue.size());
            playStation(playbackQueue.get(playbackIndex));
        }

        @Override
        public void onPlayFromSearch(String query, Bundle extras) {
            mirrorMode = false;
            if (query == null || query.trim().isEmpty()) {
                List<StationData> favorites = loadAllFavorites();
                if (!favorites.isEmpty()) {
                    currentStations = favorites;
                    currentIndex = 0;
                    playStation(favorites.get(0));
                }
                return;
            }
            String q = query;
            new Thread(() -> {
                List<StationData> stations = searchStations(q, 25);
                if (!stations.isEmpty()) {
                    currentStations = stations;
                    currentIndex = 0;
                    playStation(stations.get(0));
                }
            }).start();
        }
    };

    // --- Player Listener ---

    private final Player.Listener playerListener = new Player.Listener() {
        @Override
        public void onPlaybackStateChanged(int playbackState) {
            Log.d(TAG, "onPlaybackStateChanged: " + playbackState
                + " (IDLE=1, BUFFERING=2, READY=3, ENDED=4)");
            switch (playbackState) {
                case Player.STATE_BUFFERING:
                    updatePlaybackState(PlaybackStateCompat.STATE_BUFFERING);
                    Log.d(TAG, "Stream is buffering...");
                    startBufferingTimeout();
                    break;
                case Player.STATE_READY:
                    cancelBufferingTimeout();
                    triedProtocolFallback = false;
                    reconnectAttempts = 0; // v2.5.4: stream healthy again
                    cancelReconnect();
                    if (player.isPlaying()) {
                        updatePlaybackState(PlaybackStateCompat.STATE_PLAYING);
                        Log.d(TAG, "Stream is now playing");
                        if (currentStation != null) {
                            startAsForeground(currentStation.name, true);
                        }
                    }
                    break;
                case Player.STATE_ENDED:
                    cancelBufferingTimeout();
                    Log.w(TAG, "Stream ended unexpectedly");
                    // v2.5.4: A live radio stream should never END — treat as transient and retry.
                    if (currentStation != null && scheduleReconnect()) {
                        Log.d(TAG, "STATE_ENDED: scheduling auto-reconnect");
                    } else {
                        updatePlaybackState(PlaybackStateCompat.STATE_STOPPED);
                    }
                    break;
                case Player.STATE_IDLE:
                    cancelBufferingTimeout();
                    Log.d(TAG, "Player is idle");
                    break;
            }
        }

        @Override
        public void onPlayerError(PlaybackException error) {
            cancelBufferingTimeout();
            int code = error.errorCode;
            Log.e(TAG, "ExoPlayer error: " + error.getMessage() + " | errorCode=" + code, error);

            // v2.5.4: Auto-reconnect on transient/recoverable errors before any fallback.
            if (currentStation != null && isRecoverableError(code) && scheduleReconnect()) {
                return;
            }

            if (!triedProtocolFallback && currentStation != null) {
                tryProtocolFallback();
            } else {
                updatePlaybackState(PlaybackStateCompat.STATE_ERROR);
            }
        }

        @Override
        public void onMediaMetadataChanged(com.google.android.exoplayer2.MediaMetadata mediaMetadata) {
            // Native playback (Android Auto): the title comes with the stream ExoPlayer is reading.
            if (mirrorMode || currentStation == null) return;
            CharSequence title = mediaMetadata != null ? mediaMetadata.title : null;
            onRawSongTitle(currentStation.streamUrl, title != null ? title.toString() : "");
        }

        @Override
        public void onIsPlayingChanged(boolean isPlaying) {
            // v1.7.8: still loading with play requested -> "loading", not "paused".
            boolean loading = !isPlaying && player.getPlayWhenReady()
                && player.getPlaybackState() == Player.STATE_BUFFERING;
            updatePlaybackState(isPlaying ? PlaybackStateCompat.STATE_PLAYING
                : loading ? PlaybackStateCompat.STATE_BUFFERING : PlaybackStateCompat.STATE_PAUSED);
            if (currentStation != null) {
                startAsForeground(currentStation.name, isPlaying || loading);
            }
        }
    };

    // --- Buffering Timeout & Protocol Fallback ---

    private void startBufferingTimeout() {
        cancelBufferingTimeout();
        bufferingTimeoutRunnable = () -> {
            Log.w(TAG, "Buffering timeout (" + (STREAM_BUFFER_TIMEOUT_MS / 1000) + "s) - trying protocol fallback");
            if (currentStation != null && !triedProtocolFallback) {
                tryProtocolFallback();
            }
        };
        handler.postDelayed(bufferingTimeoutRunnable, STREAM_BUFFER_TIMEOUT_MS);
    }

    private void cancelBufferingTimeout() {
        if (bufferingTimeoutRunnable != null) {
            handler.removeCallbacks(bufferingTimeoutRunnable);
            bufferingTimeoutRunnable = null;
        }
    }

    // --- v2.5.4: Auto-reconnect on transient stream errors ---

    private boolean isRecoverableError(int code) {
        switch (code) {
            case PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_FAILED:
            case PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_TIMEOUT:
            case PlaybackException.ERROR_CODE_IO_UNSPECIFIED:
            case PlaybackException.ERROR_CODE_IO_BAD_HTTP_STATUS:
            case PlaybackException.ERROR_CODE_IO_NO_PERMISSION:
            case PlaybackException.ERROR_CODE_PARSING_CONTAINER_MALFORMED:
            case PlaybackException.ERROR_CODE_PARSING_MANIFEST_MALFORMED:
                return true;
            default:
                return false;
        }
    }

    private boolean scheduleReconnect() {
        if (currentStation == null) return false;
        if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
            Log.w(TAG, "scheduleReconnect: max attempts reached (" + MAX_RECONNECT_ATTEMPTS + ")");
            return false;
        }
        long delay = RECONNECT_BACKOFF_MS[Math.min(reconnectAttempts, RECONNECT_BACKOFF_MS.length - 1)];
        reconnectAttempts++;
        final int attempt = reconnectAttempts;
        Log.d(TAG, "scheduleReconnect: attempt " + attempt + "/" + MAX_RECONNECT_ATTEMPTS + " in " + delay + "ms");
        updatePlaybackState(PlaybackStateCompat.STATE_BUFFERING);
        cancelReconnect();
        reconnectRunnable = () -> {
            if (currentStation == null) return;
            String url = currentStation.streamUrl;
            Log.d(TAG, "Reconnect attempt " + attempt + " on " + url);
            try {
                player.stop();
                player.clearMediaItems();
                player.setMediaItem(MediaItem.fromUri(url));
                player.prepare();
                player.setVolume(1.0f);
                player.play();
            } catch (Exception e) {
                Log.e(TAG, "Reconnect attempt " + attempt + " failed: " + e.getMessage(), e);
            }
        };
        handler.postDelayed(reconnectRunnable, delay);
        return true;
    }

    private void cancelReconnect() {
        if (reconnectRunnable != null) {
            handler.removeCallbacks(reconnectRunnable);
            reconnectRunnable = null;
        }
    }

    private void forceResetPlayerForSwitch() {
        cancelBufferingTimeout();
        cancelReconnect();
        reconnectAttempts = 0; // v2.5.4: fresh counter for new station
        player.setPlayWhenReady(false);
        player.pause();
        player.stop();
        player.clearMediaItems();
        // v1.4.2: do NOT push STATE_STOPPED here — this is an internal teardown right before
        // we load the next stream. Emitting STOPPED makes the Android Auto UI flicker
        // (controls vanish then reappear). Stay in BUFFERING so AA shows continuous loading.
        updatePlaybackState(PlaybackStateCompat.STATE_BUFFERING);
    }

    private void tryProtocolFallback() {
        triedProtocolFallback = true;
        if (currentStation == null) return;
        String url = currentStation.streamUrl;
        String fallbackUrl;
        if (url.startsWith("https://")) {
            fallbackUrl = url.replace("https://", "http://");
        } else if (url.startsWith("http://")) {
            fallbackUrl = url.replace("http://", "https://");
        } else {
            return;
        }

        Log.d(TAG, "Protocol fallback: " + url + " -> " + fallbackUrl);
        handler.post(() -> {
            forceResetPlayerForSwitch();
            player.setMediaItem(MediaItem.fromUri(fallbackUrl));
            player.prepare();
            player.setVolume(1.0f);
            player.play();
            updatePlaybackState(PlaybackStateCompat.STATE_BUFFERING);
        });
    }

    private String resolveStreamUrlSafely(String urlStr) {
        Future<String> future = streamResolverExecutor.submit(() -> resolveStreamUrl(urlStr));
        try {
            return future.get(RESOLVE_TIMEOUT_MS, TimeUnit.MILLISECONDS);
        } catch (TimeoutException e) {
            future.cancel(true);
            Log.w(TAG, "resolveStreamUrl timeout (" + RESOLVE_TIMEOUT_MS + "ms), using raw URL");
            return urlStr;
        } catch (InterruptedException e) {
            future.cancel(true);
            Thread.currentThread().interrupt();
            Log.w(TAG, "resolveStreamUrl interrupted, using raw URL");
            return urlStr;
        } catch (Exception e) {
            future.cancel(true);
            Log.w(TAG, "resolveStreamUrl failed, using raw URL: " + e.getMessage());
            return urlStr;
        }
    }

    // --- Stream URL Resolution ---

    private String resolveStreamUrl(String urlStr) {
        Log.d(TAG, "resolveStreamUrl: " + urlStr);
        try {
            String resolved = followRedirects(urlStr, 5);

            String contentType = "";
            try {
                HttpURLConnection headConn = (HttpURLConnection) new URL(resolved).openConnection();
                headConn.setRequestMethod("HEAD");
                headConn.setConnectTimeout(NETWORK_TIMEOUT_MS);
                headConn.setReadTimeout(NETWORK_TIMEOUT_MS);
                headConn.setRequestProperty("User-Agent", USER_AGENT);
                headConn.setInstanceFollowRedirects(true);
                contentType = headConn.getContentType();
                headConn.disconnect();
                if (contentType == null) contentType = "";
                contentType = contentType.toLowerCase();
                Log.d(TAG, "Content-Type for " + resolved + ": " + contentType);
            } catch (Exception e) {
                Log.w(TAG, "HEAD request failed, falling back to extension detection: " + e.getMessage());
            }

            String lower = resolved.toLowerCase();
            boolean isPls = contentType.contains("audio/x-scpls") || lower.endsWith(".pls") || lower.contains(".pls?");
            boolean isM3u = contentType.contains("audio/mpegurl") || contentType.contains("audio/x-mpegurl")
                || lower.endsWith(".m3u") || lower.endsWith(".m3u8") || lower.contains(".m3u?");

            if (isM3u) {
                String fromPlaylist = parseM3uPlaylist(resolved);
                if (fromPlaylist != null) {
                    Log.d(TAG, "Resolved from M3U: " + fromPlaylist);
                    return fromPlaylist;
                }
            } else if (isPls) {
                String fromPlaylist = parsePlsPlaylist(resolved);
                if (fromPlaylist != null) {
                    Log.d(TAG, "Resolved from PLS: " + fromPlaylist);
                    return fromPlaylist;
                }
            }
            Log.d(TAG, "Resolved URL: " + resolved);
            return resolved;
        } catch (Exception e) {
            Log.w(TAG, "resolveStreamUrl failed, using original: " + e.getMessage());
            return urlStr;
        }
    }

    private String followRedirects(String urlStr, int maxRedirects) throws Exception {
        String current = urlStr;
        for (int i = 0; i < maxRedirects; i++) {
            HttpURLConnection conn = (HttpURLConnection) new URL(current).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(NETWORK_TIMEOUT_MS);
            conn.setReadTimeout(NETWORK_TIMEOUT_MS);
            conn.setRequestMethod("HEAD");
            conn.setRequestProperty("User-Agent", USER_AGENT);
            int code;
            try {
                code = conn.getResponseCode();
            } catch (Exception e) {
                conn.disconnect();
                conn = (HttpURLConnection) new URL(current).openConnection();
                conn.setInstanceFollowRedirects(false);
                conn.setConnectTimeout(NETWORK_TIMEOUT_MS);
                conn.setReadTimeout(NETWORK_TIMEOUT_MS);
                conn.setRequestMethod("GET");
                conn.setRequestProperty("User-Agent", USER_AGENT);
                code = conn.getResponseCode();
            }
            if (code >= 300 && code < 400) {
                String location = conn.getHeaderField("Location");
                conn.disconnect();
                if (location == null || location.isEmpty()) break;
                if (location.startsWith("/")) {
                    URL base = new URL(current);
                    location = base.getProtocol() + "://" + base.getHost() + location;
                }
                Log.d(TAG, "Redirect " + code + ": " + current + " -> " + location);
                current = location;
            } else {
                conn.disconnect();
                break;
            }
        }
        return current;
    }

    private String parseM3uPlaylist(String urlStr) {
        try {
            String content = httpGet(urlStr);
            String[] lines = content.split("\n");
            for (String line : lines) {
                line = line.trim();
                if (!line.isEmpty() && !line.startsWith("#")) {
                    return line;
                }
            }
        } catch (Exception e) {
            Log.w(TAG, "parseM3uPlaylist error: " + e.getMessage());
        }
        return null;
    }

    private String parsePlsPlaylist(String urlStr) {
        try {
            String content = httpGet(urlStr);
            String[] lines = content.split("\n");
            for (String line : lines) {
                line = line.trim();
                if (line.toLowerCase().matches("^file\\d+=.*")) {
                    String url = line.substring(line.indexOf('=') + 1).trim();
                    if (!url.isEmpty()) return url;
                }
            }
        } catch (Exception e) {
            Log.w(TAG, "parsePlsPlaylist error: " + e.getMessage());
        }
        return null;
    }

    // --- Playback Helpers ---

    /**
     * Updates the playback queue used by skipToNext/skipToPrevious.
     * Priority: if the station belongs to Favorites, the queue IS the favorites list
     * (so next/previous always navigates inside Favorites, per UX requirement).
     * Otherwise the queue falls back to the current browsing list, or a single-item queue.
     */
    private void updatePlaybackQueueFor(StationData station) {
        if (station == null) return;
        List<StationData> favorites = loadAllFavorites();
        for (int i = 0; i < favorites.size(); i++) {
            if (favorites.get(i).id.equals(station.id)) {
                playbackQueue = favorites;
                playbackIndex = i;
                Log.d(TAG, "Playback queue = FAVORITES (" + favorites.size() + " items), index=" + i);
                return;
            }
        }
        // Not in favorites: try to keep position in the currently browsed list
        for (int i = 0; i < currentStations.size(); i++) {
            if (currentStations.get(i).id.equals(station.id)) {
                playbackQueue = new ArrayList<>(currentStations);
                playbackIndex = i;
                Log.d(TAG, "Playback queue = browsing list (" + playbackQueue.size() + " items), index=" + i);
                return;
            }
        }
        // v1.7.8: no favorite, no browsed list -> recent stations.
        List<StationData> recents = loadStations(KEY_RECENTS);
        if (recents.size() > 1) {
            playbackQueue = recents;
            playbackIndex = indexOfStation(recents, station);
            Log.d(TAG, "Playback queue = RECENTS (" + recents.size() + " items), index=" + playbackIndex);
            return;
        }
        // Last resort: single-item queue
        playbackQueue = new ArrayList<>();
        playbackQueue.add(station);
        playbackIndex = 0;
        Log.d(TAG, "Playback queue = single station");
    }

    /**
     * v1.3.4: Mirror-mode aware seed of the playback queue.
     * Called from onStartCommand(ACTION_UPDATE) and defensively from onSkipTo* handlers
     * so the steering wheel Next/Previous always navigates inside Favorites — even when
     * playback was started by the WebView at vehicle startup (mirror mode bypasses
     * playStation() and therefore updatePlaybackQueueFor()).
     *
     * Behaviour:
     *  - Current station is in Favorites -> queue = Favorites, index = its position.
     *  - Current station NOT in Favorites but Favorites non-empty -> queue = Favorites,
     *    index = -1 (Next jumps to first favorite, Previous jumps to last).
     *  - Favorites empty + a current station -> single-item queue (no-op skip).
     *  - No favorites and no current station -> empty queue (skip handlers no-op).
     */
    private void seedPlaybackQueueFromFavorites(StationData station) {
        List<StationData> favorites = loadAllFavorites();
        if (!favorites.isEmpty()) {
            if (station != null) {
                for (int i = 0; i < favorites.size(); i++) {
                    if (favorites.get(i).id.equals(station.id)) {
                        playbackQueue = favorites;
                        playbackIndex = i;
                        Log.d(TAG, "[seed] queue = FAVORITES (" + favorites.size() + "), index=" + i + " (current is favorite)");
                        return;
                    }
                }
            }
            playbackQueue = favorites;
            playbackIndex = -1;
            Log.d(TAG, "[seed] queue = FAVORITES (" + favorites.size() + "), index=-1 (current not in favorites)");
            return;
        }
        // v1.7.8: no favorite ticked for the car -> browse the recent stations.
        List<StationData> recents = loadStations(KEY_RECENTS);
        if (!recents.isEmpty() && !(recents.size() == 1 && indexOfStation(recents, station) == 0)) {
            playbackQueue = recents;
            playbackIndex = indexOfStation(recents, station);
            Log.d(TAG, "[seed] queue = RECENTS (" + recents.size() + "), index=" + playbackIndex);
            return;
        }
        if (station != null) {
            playbackQueue = new ArrayList<>();
            playbackQueue.add(station);
            playbackIndex = 0;
            Log.d(TAG, "[seed] queue = single (no favorites)");
        } else {
            playbackQueue = new ArrayList<>();
            playbackIndex = -1;
            Log.d(TAG, "[seed] queue empty (no favorites, no current station)");
        }
    }

    /** Position of a station in a list by id, or -1. */
    private static int indexOfStation(List<StationData> list, StationData station) {
        if (station == null || station.id == null) return -1;
        for (int i = 0; i < list.size(); i++) {
            if (station.id.equals(list.get(i).id)) return i;
        }
        return -1;
    }

    private void playStation(StationData station) {
        Log.d(TAG, "playStation: " + station.name + " | URL: " + station.streamUrl);
        // Native playback: ExoPlayer delivers the titles itself, no side connection needed.
        currentSongDisplay = "";
        if (icyReader != null) icyReader.stop();
        currentStation = station;
        saveLastStation(station);
        updatePlaybackQueueFor(station);
        triedProtocolFallback = false;
        cancelBufferingTimeout();

        final int requestSeq = playbackRequestSeq.incrementAndGet();
        startPending = false;
        reloadOnPlay = false;

        // CRITICAL: Start foreground BEFORE requesting audio focus (Android 14+ requirement)
        startAsForeground(station.name, true);

        // Artwork: use station logo or fallback to placeholder
        Uri artworkUri;
        if (station.logo != null && !station.logo.isEmpty()) {
            artworkUri = Uri.parse(station.logo.replace("http://", "https://"));
        } else {
            artworkUri = Uri.parse("android.resource://" + getPackageName() + "/drawable/station_placeholder");
        }

        MediaMetadataCompat metadata = new MediaMetadataCompat.Builder()
            .putString(MediaMetadataCompat.METADATA_KEY_MEDIA_ID, station.id)
            .putString(MediaMetadataCompat.METADATA_KEY_TITLE, station.name)
            .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, "Radio Sphere")
            .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, "Live")
            .putString(MediaMetadataCompat.METADATA_KEY_DISPLAY_ICON_URI, artworkUri.toString())
            .putString(MediaMetadataCompat.METADATA_KEY_ART_URI, artworkUri.toString())
            .putString(MediaMetadataCompat.METADATA_KEY_ALBUM_ART_URI, artworkUri.toString())
            .putLong(MediaMetadataCompat.METADATA_KEY_DURATION, -1)
            .build();

        mediaSession.setMetadata(metadata);

        // v1.7.8: refused sound (call in progress...) -> the button goes back to "play".
        if (!requestAudioFocus()) {
            Log.w(AA_TAG, "playStation: audio focus refused, staying paused");
            updatePlaybackState(PlaybackStateCompat.STATE_PAUSED);
            startAsForeground(station.name, false);
            return;
        }
        updatePlaybackState(PlaybackStateCompat.STATE_BUFFERING);
        startPending = true;

        // Resolve URL in background then play (stale requests are ignored)
        new Thread(() -> {
            String resolvedUrl = resolveStreamUrlSafely(station.streamUrl);
            Log.d(TAG, "Playing resolved URL: " + resolvedUrl);

            handler.post(() -> {
                if (requestSeq != playbackRequestSeq.get()) {
                    Log.d(TAG, "Ignoring stale play request for " + station.name);
                    return;
                }

                startPending = false;
                forceResetPlayerForSwitch();
                player.setMediaItem(MediaItem.fromUri(resolvedUrl));
                player.prepare();
                player.setVolume(1.0f);
                player.play();
                updatePlaybackState(PlaybackStateCompat.STATE_BUFFERING);
            });
        }).start();
    }

    private void updatePlaybackState(int state) {
        long actions = PlaybackStateCompat.ACTION_PLAY
            | PlaybackStateCompat.ACTION_PAUSE
            | PlaybackStateCompat.ACTION_STOP
            | PlaybackStateCompat.ACTION_PLAY_PAUSE
            | PlaybackStateCompat.ACTION_PREPARE
            | PlaybackStateCompat.ACTION_SKIP_TO_NEXT
            | PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS
            | PlaybackStateCompat.ACTION_PLAY_FROM_SEARCH
            | PlaybackStateCompat.ACTION_PLAY_FROM_MEDIA_ID;

        PlaybackStateCompat.Builder builder = new PlaybackStateCompat.Builder()
            .setActions(actions)
            .setState(state, PlaybackStateCompat.PLAYBACK_POSITION_UNKNOWN, 1.0f);

        if (state == PlaybackStateCompat.STATE_ERROR) {
            builder.setErrorMessage(PlaybackStateCompat.ERROR_CODE_APP_ERROR,
                "Impossible de lire cette station");
        }

        mediaSession.setPlaybackState(builder.build());
    }

    // --- Data Helpers ---

    /**
     * v1.4.3: Native Skip queue uses the AA-flagged favorites only (same list the
     * user curated for the car). Previously fell back to ALL favorites via
     * KEY_ALL_FAVORITES — that was inconsistent with the JS mirror-mode queue and
     * surprised users (steering wheel zapped through phone-only favorites).
     */
    private List<StationData> loadAllFavorites() {
        return loadStations(KEY_FAVORITES);
    }

    private List<StationData> loadStations(String key) {
        String json = getSharedPreferences(PREFS_NAME, MODE_PRIVATE).getString(key, "[]");
        return parseStationsJson(json);
    }

    /** v1.4.3: persist the last station actually played, used to rehydrate AA on cold boot. */
    private void saveLastStation(StationData s) {
        if (s == null) return;
        try {
            JSONObject o = new JSONObject();
            o.put("id", s.id);
            o.put("name", s.name);
            o.put("streamUrl", s.streamUrl);
            o.put("logo", s.logo == null ? "" : s.logo);
            o.put("country", s.country == null ? "" : s.country);
            o.put("tags", s.tags == null ? "" : s.tags);
            getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                .edit().putString(KEY_LAST_STATION, o.toString()).apply();
        } catch (Exception e) {
            Log.e(TAG, "saveLastStation error", e);
        }
    }

    /** v1.4.3: read back the persisted last station, or null if none. */
    private StationData loadLastStation() {
        String json = getSharedPreferences(PREFS_NAME, MODE_PRIVATE).getString(KEY_LAST_STATION, "");
        if (json == null || json.isEmpty()) return null;
        try {
            JSONObject o = new JSONObject(json);
            String url = o.optString("streamUrl", "");
            if (url.isEmpty()) return null;
            return new StationData(
                o.optString("id", ""),
                o.optString("name", "Unknown"),
                url,
                o.optString("logo", ""),
                o.optString("country", ""),
                o.optString("tags", "")
            );
        } catch (Exception e) {
            Log.e(TAG, "loadLastStation error", e);
            return null;
        }
    }

    private List<StationData> parseStationsJson(String json) {
        List<StationData> list = new ArrayList<>();
        try {
            JSONArray arr = new JSONArray(json);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject obj = arr.getJSONObject(i);
                String streamUrl = obj.optString("streamUrl", "");
                if (!streamUrl.isEmpty()) {
                    list.add(new StationData(
                        obj.optString("id", ""),
                        obj.optString("name", "Unknown"),
                        streamUrl,
                        obj.optString("logo", ""),
                        obj.optString("country", ""),
                        obj.optString("tags", "")
                    ));
                }
            }
        } catch (Exception e) {
            Log.e(TAG, "parseStationsJson error", e);
        }
        return list;
    }

    /**
     * v1.3.2: Fetch up to `limit` discovery stations.
     * If country is provided, returns the most-clicked stations for that country.
     * Otherwise falls back to global top-voted stations.
     */
    private List<StationData> fetchDiscoveries(String country, int limit) {
        boolean hasCountry = country != null && !country.trim().isEmpty();
        for (String mirror : API_MIRRORS) {
            try {
                String url;
                if (hasCountry) {
                    url = mirror + "/json/stations/search"
                        + "?country=" + Uri.encode(country)
                        + "&order=clickcount&reverse=true"
                        + "&limit=" + limit
                        + "&hidebroken=true";
                } else {
                    url = mirror + "/json/stations/topvote"
                        + "?limit=" + limit + "&hidebroken=true";
                }
                List<StationData> result = parseApiResponse(httpGet(url));
                if (!result.isEmpty()) return result;
            } catch (Exception e) { /* next */ }
        }
        return new ArrayList<>();
    }

    /**
     * Fetch a single station by UUID from radio-browser API.
     * Used as last-resort fallback in onPlayFromMediaId.
     */
    private StationData fetchStationByUuid(String uuid) {
        for (String mirror : API_MIRRORS) {
            try {
                String url = mirror + "/json/stations/byuuid/" + Uri.encode(uuid);
                List<StationData> results = parseApiResponse(httpGet(url));
                if (!results.isEmpty()) return results.get(0);
            } catch (Exception e) { /* next mirror */ }
        }
        return null;
    }

    private List<StationData> searchStations(String query, int limit) {
        List<StationData> nameResults = new ArrayList<>();
        List<StationData> tagResults = new ArrayList<>();

        for (String mirror : API_MIRRORS) {
            try {
                String nameUrl = mirror + "/json/stations/search?name=" + Uri.encode(query)
                    + "&limit=" + limit + "&order=votes&reverse=true&hidebroken=true";
                nameResults = parseApiResponse(httpGet(nameUrl));
                break;
            } catch (Exception e) { /* next mirror */ }
        }

        for (String mirror : API_MIRRORS) {
            try {
                String tagUrl = mirror + "/json/stations/search?tag=" + Uri.encode(query)
                    + "&limit=" + limit + "&order=votes&reverse=true&hidebroken=true";
                tagResults = parseApiResponse(httpGet(tagUrl));
                break;
            } catch (Exception e) { /* next mirror */ }
        }

        java.util.LinkedHashMap<String, StationData> map = new java.util.LinkedHashMap<>();
        for (StationData s : nameResults) map.put(s.id, s);
        for (StationData s : tagResults) if (!map.containsKey(s.id)) map.put(s.id, s);
        return new ArrayList<>(map.values());
    }

    private String httpGet(String urlStr) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        conn.setRequestMethod("GET");
        conn.setConnectTimeout(NETWORK_TIMEOUT_MS);
        conn.setReadTimeout(NETWORK_TIMEOUT_MS);
        conn.setRequestProperty("User-Agent", USER_AGENT);
        conn.setInstanceFollowRedirects(true);
        BufferedReader reader = new BufferedReader(new InputStreamReader(conn.getInputStream()));
        StringBuilder sb = new StringBuilder();
        String line;
        while ((line = reader.readLine()) != null) sb.append(line).append("\n");
        reader.close();
        conn.disconnect();
        return sb.toString();
    }

    private List<StationData> parseApiResponse(String json) {
        List<StationData> list = new ArrayList<>();
        try {
            JSONArray arr = new JSONArray(json);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject obj = arr.getJSONObject(i);
                String streamUrl = obj.optString("url_resolved", obj.optString("url", ""));
                if (!streamUrl.isEmpty()) {
                    list.add(new StationData(
                        obj.optString("stationuuid", ""),
                        obj.optString("name", "Unknown"),
                        streamUrl,
                        obj.optString("favicon", ""),
                        obj.optString("country", ""),
                        obj.optString("tags", "")
                    ));
                }
            }
        } catch (Exception e) {
            Log.e(TAG, "parseApiResponse error", e);
        }
        return list;
    }

    // --- MediaItem Builders ---

    private List<MediaBrowserCompat.MediaItem> toMediaItems(List<StationData> stations) {
        List<MediaBrowserCompat.MediaItem> items = new ArrayList<>();
        for (StationData s : stations) items.add(stationToMediaItem(s));
        return items;
    }

    private MediaBrowserCompat.MediaItem stationToMediaItem(StationData station) {
        Uri artworkUri;
        if (station.logo != null && !station.logo.isEmpty()) {
            artworkUri = Uri.parse(station.logo.replace("http://", "https://"));
        } else {
            artworkUri = Uri.parse("android.resource://" + getPackageName() + "/drawable/station_placeholder");
        }

        MediaDescriptionCompat desc = new MediaDescriptionCompat.Builder()
            .setMediaId(STATION_PREFIX + station.id)
            .setTitle(station.name)
            .setSubtitle("Radio Sphere")
            .setIconUri(artworkUri)
            .build();

        return new MediaBrowserCompat.MediaItem(desc, MediaBrowserCompat.MediaItem.FLAG_PLAYABLE);
    }

    private MediaBrowserCompat.MediaItem buildBrowsableItem(String mediaId, String title, String subtitle) {
        MediaDescriptionCompat desc = new MediaDescriptionCompat.Builder()
            .setMediaId(mediaId)
            .setTitle(title)
            .setSubtitle(subtitle)
            .build();
        return new MediaBrowserCompat.MediaItem(desc, MediaBrowserCompat.MediaItem.FLAG_BROWSABLE);
    }

    private MediaBrowserCompat.MediaItem buildInfoItem(String title, String subtitle) {
        MediaDescriptionCompat desc = new MediaDescriptionCompat.Builder()
            .setMediaId("info:" + title)
            .setTitle(title)
            .setSubtitle(subtitle)
            .build();
        return new MediaBrowserCompat.MediaItem(desc, MediaBrowserCompat.MediaItem.FLAG_BROWSABLE);
    }
}
