package com.fhm.radiosphere;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.media.AudioManager;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.util.Log;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import com.google.android.exoplayer2.C;
import com.google.android.exoplayer2.ExoPlayer;
import com.google.android.exoplayer2.MediaItem;
import com.google.android.exoplayer2.PlaybackException;
import com.google.android.exoplayer2.Player;
import com.google.android.exoplayer2.audio.AudioAttributes;
import com.google.android.exoplayer2.source.DefaultMediaSourceFactory;
import com.google.android.exoplayer2.upstream.DefaultDataSource;
import com.google.android.exoplayer2.upstream.DefaultHttpDataSource;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * AlarmService — Radio alarm (Premium).
 *
 * Foreground service (type mediaPlayback) started by AlarmReceiver at the alarm time.
 * Independent from the WebView and from RadioBrowserService (Android Auto):
 *   - plays the station with its own ExoPlayer on the ALARM audio stream, so it rings
 *     even when the media volume is at zero;
 *   - raises the volume progressively (fade-in);
 *   - falls back to the phone's alarm ringtone when the radio has not started
 *     within 20 s or fails (no network, dead stream);
 *   - shows a notification with Stop / Snooze, visible on the lock screen;
 *   - stops by itself after 60 minutes.
 */
public class AlarmService extends Service {

    private static final String TAG = "RadioAlarm";

    public static final String ACTION_START = "com.fhm.radiosphere.ALARM_START";
    public static final String ACTION_STOP = "com.fhm.radiosphere.ALARM_STOP";
    public static final String ACTION_SNOOZE = "com.fhm.radiosphere.ALARM_SNOOZE";

    private static final String CHANNEL_ID = "radio_alarm";
    private static final int NOTIFICATION_ID = 7100;
    private static final long FALLBACK_DELAY_MS = 20_000L;
    private static final long AUTO_STOP_MS = 60L * 60L * 1000L;
    private static final long FADE_STEP_MS = 1_000L;
    private static final float FADE_START_VOLUME = 0.05f;

    private static volatile boolean ringing = false;
    private static volatile boolean fallback = false;

    public static boolean isRinging() { return ringing; }
    public static boolean isFallback() { return fallback; }

    private final Handler handler = new Handler(Looper.getMainLooper());
    private ExoPlayer player;
    private Ringtone ringtone;
    private PowerManager.WakeLock wakeLock;
    private boolean radioStarted = false;
    private long fadeStartedAt = 0L;
    private int fadeSeconds = 0;
    private int session = 0;

    private final Runnable fallbackRunnable = new Runnable() {
        @Override public void run() {
            if (ringing && !radioStarted) startFallbackRingtone();
        }
    };

    private final Runnable autoStopRunnable = new Runnable() {
        @Override public void run() { stopAlarm(); }
    };

    private final Runnable fadeRunnable = new Runnable() {
        @Override public void run() {
            if (player == null || !ringing || fallback) return;
            float elapsed = (System.currentTimeMillis() - fadeStartedAt) / 1000f;
            if (fadeSeconds <= 0 || elapsed >= fadeSeconds) {
                player.setVolume(1f);
                return;
            }
            float volume = FADE_START_VOLUME + (1f - FADE_START_VOLUME) * (elapsed / fadeSeconds);
            player.setVolume(volume);
            handler.postDelayed(this, FADE_STEP_MS);
        }
    };

    @Nullable
    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : null;
        if (ACTION_START.equals(action)) {
            startAlarm();
        } else if (ACTION_SNOOZE.equals(action)) {
            snoozeAlarm();
        } else {
            stopAlarm();
        }
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        releaseAll();
        if (ringing) {
            ringing = false;
            fallback = false;
            AlarmPlugin.notifyRinging(false, false);
        }
        super.onDestroy();
    }

    // ── Start ────────────────────────────────────────────────────────

    private void startAlarm() {
        SharedPreferences prefs = AlarmReceiver.prefs(this);

        // Must be the very first thing: Android gives 5 s to go foreground.
        goForeground(buildNotification(prefs, false));

        releaseAll();
        session++;
        ringing = true;
        fallback = false;
        radioStarted = false;
        fadeSeconds = prefs.getInt(AlarmReceiver.KEY_FADE_SECONDS, 60);

        acquireWakeLock();
        requestAlarmAudioFocus();
        AlarmPlugin.notifyRinging(true, false);

        handler.postDelayed(fallbackRunnable, FALLBACK_DELAY_MS);
        handler.postDelayed(autoStopRunnable, AUTO_STOP_MS);

        final String rawUrl = prefs.getString(AlarmReceiver.KEY_STREAM_URL, "");
        if (rawUrl == null || rawUrl.isEmpty()) {
            startFallbackRingtone();
            return;
        }
        final int mySession = session;
        // Playlist links (.pls / .m3u) are resolved off the main thread.
        new Thread(new Runnable() {
            @Override public void run() {
                final String url = resolvePlaylist(rawUrl);
                handler.post(new Runnable() {
                    @Override public void run() {
                        if (!ringing || fallback || mySession != session) return;
                        startRadio(url);
                    }
                });
            }
        }, "RadioAlarmResolve").start();
    }

    private void startRadio(String url) {
        try {
            DefaultHttpDataSource.Factory http = new DefaultHttpDataSource.Factory()
                .setUserAgent("RadioSphere/Alarm (Android)")
                .setAllowCrossProtocolRedirects(true)
                .setConnectTimeoutMs(10_000)
                .setReadTimeoutMs(10_000);
            DefaultDataSource.Factory dataSource = new DefaultDataSource.Factory(this, http);
            player = new ExoPlayer.Builder(this)
                .setMediaSourceFactory(new DefaultMediaSourceFactory(dataSource))
                .build();
            AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(C.USAGE_ALARM)
                .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
                .build();
            // Audio focus is requested manually: ExoPlayer only auto-handles it for media/game usages.
            player.setAudioAttributes(attrs, false);
            player.setWakeMode(C.WAKE_MODE_NETWORK);
            player.setVolume(fadeSeconds > 0 ? FADE_START_VOLUME : 1f);
            player.addListener(new Player.Listener() {
                @Override public void onIsPlayingChanged(boolean isPlaying) {
                    if (isPlaying && !radioStarted) {
                        radioStarted = true;
                        handler.removeCallbacks(fallbackRunnable);
                        fadeStartedAt = System.currentTimeMillis();
                        handler.removeCallbacks(fadeRunnable);
                        handler.post(fadeRunnable);
                        Log.d(TAG, "Radio started");
                    }
                }
                @Override public void onPlayerError(PlaybackException error) {
                    Log.w(TAG, "Radio failed: " + error.getMessage());
                    if (ringing) startFallbackRingtone();
                }
            });
            player.setMediaItem(MediaItem.fromUri(url));
            player.prepare();
            player.setPlayWhenReady(true);
        } catch (Exception e) {
            Log.w(TAG, "Unable to start the radio: " + e.getMessage());
            startFallbackRingtone();
        }
    }

    /** The radio did not start: ring with the phone's own alarm sound. */
    private void startFallbackRingtone() {
        if (fallback || !ringing) return;
        fallback = true;
        handler.removeCallbacks(fallbackRunnable);
        handler.removeCallbacks(fadeRunnable);
        releasePlayer();
        try {
            Uri uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
            if (uri == null) uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
            if (uri == null) uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
            ringtone = RingtoneManager.getRingtone(this, uri);
            if (ringtone != null) {
                ringtone.setAudioAttributes(new android.media.AudioAttributes.Builder()
                    .setUsage(android.media.AudioAttributes.USAGE_ALARM)
                    .setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build());
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) ringtone.setLooping(true);
                ringtone.play();
            }
        } catch (Exception e) {
            Log.e(TAG, "Fallback ringtone failed: " + e.getMessage());
        }
        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(NOTIFICATION_ID, buildNotification(AlarmReceiver.prefs(this), true));
        } catch (Exception ignored) { }
        AlarmPlugin.notifyRinging(true, true);
    }

    // ── Stop / snooze ────────────────────────────────────────────────

    private void stopAlarm() {
        AlarmReceiver.cancelSnooze(this);
        finish();
    }

    private void snoozeAlarm() {
        if (ringing) {
            int minutes = AlarmReceiver.prefs(this).getInt(AlarmReceiver.KEY_SNOOZE_MINUTES, 9);
            AlarmReceiver.armSnooze(this, System.currentTimeMillis() + minutes * 60_000L);
        }
        finish();
    }

    private void finish() {
        releaseAll();
        boolean wasRinging = ringing;
        ringing = false;
        fallback = false;
        if (wasRinging) AlarmPlugin.notifyRinging(false, false);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                stopForeground(STOP_FOREGROUND_REMOVE);
            } else {
                stopForeground(true);
            }
        } catch (Exception ignored) { }
        stopSelf();
    }

    private void releasePlayer() {
        if (player != null) {
            try { player.stop(); } catch (Exception ignored) { }
            try { player.release(); } catch (Exception ignored) { }
            player = null;
        }
    }

    private void releaseAll() {
        handler.removeCallbacks(fallbackRunnable);
        handler.removeCallbacks(autoStopRunnable);
        handler.removeCallbacks(fadeRunnable);
        releasePlayer();
        if (ringtone != null) {
            try { ringtone.stop(); } catch (Exception ignored) { }
            ringtone = null;
        }
        try {
            AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (am != null) am.abandonAudioFocus(null);
        } catch (Exception ignored) { }
        if (wakeLock != null) {
            try { if (wakeLock.isHeld()) wakeLock.release(); } catch (Exception ignored) { }
            wakeLock = null;
        }
    }

    // ── Helpers ──────────────────────────────────────────────────────

    private void acquireWakeLock() {
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm == null) return;
            wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "RadioSphere:Alarm");
            wakeLock.setReferenceCounted(false);
            wakeLock.acquire(AUTO_STOP_MS + 60_000L);
        } catch (Exception e) {
            Log.w(TAG, "WakeLock unavailable: " + e.getMessage());
        }
    }

    @SuppressWarnings("deprecation")
    private void requestAlarmAudioFocus() {
        try {
            AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (am != null) am.requestAudioFocus(null, AudioManager.STREAM_ALARM, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT);
        } catch (Exception ignored) { }
    }

    private void goForeground(Notification notification) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            } else {
                startForeground(NOTIFICATION_ID, notification);
            }
        } catch (Exception e) {
            Log.e(TAG, "startForeground failed: " + e.getMessage());
        }
    }

    private PendingIntent servicePendingIntent(String action, int requestCode) {
        Intent intent = new Intent(this, AlarmService.class);
        intent.setAction(action);
        return PendingIntent.getService(this, requestCode, intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private Notification buildNotification(SharedPreferences prefs, boolean isFallback) {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && nm != null) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID, "Radio Sphere Alarm", NotificationManager.IMPORTANCE_HIGH);
            channel.setDescription("Radio Sphere alarm clock");
            channel.setSound(null, null); // the alarm itself is the sound
            channel.enableVibration(false);
            channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(channel);
        }

        String title = prefs.getString(AlarmReceiver.KEY_LABEL_TITLE, "Radio alarm");
        String station = prefs.getString(AlarmReceiver.KEY_NAME, "");
        String text = isFallback
            ? prefs.getString(AlarmReceiver.KEY_LABEL_FALLBACK, "Radio unavailable")
            : station;

        int icon = getResources().getIdentifier("ic_notification", "drawable", getPackageName());
        if (icon == 0) icon = android.R.drawable.ic_lock_idle_alarm;

        Intent launch = getPackageManager().getLaunchIntentForPackage(getPackageName());
        if (launch == null) launch = new Intent();
        PendingIntent content = PendingIntent.getActivity(this, 7101, launch,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(icon)
            .setContentTitle(title)
            .setContentText(text)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setShowWhen(true)
            .setContentIntent(content)
            .addAction(0, prefs.getString(AlarmReceiver.KEY_LABEL_STOP, "Stop"),
                servicePendingIntent(ACTION_STOP, 7102))
            .addAction(0, prefs.getString(AlarmReceiver.KEY_LABEL_SNOOZE, "Snooze"),
                servicePendingIntent(ACTION_SNOOZE, 7103))
            .build();
    }

    /**
     * Returns the first stream found in a .pls / .m3u playlist link, or the link itself.
     * HLS (.m3u8) and direct streams are returned unchanged. Runs on a background thread.
     */
    private static String resolvePlaylist(String urlStr) {
        String lower = urlStr.toLowerCase();
        int query = lower.indexOf('?');
        String path = query >= 0 ? lower.substring(0, query) : lower;
        boolean isPls = path.endsWith(".pls");
        boolean isM3u = path.endsWith(".m3u");
        if (!isPls && !isM3u) return urlStr;

        HttpURLConnection conn = null;
        try {
            conn = (HttpURLConnection) new URL(urlStr).openConnection();
            conn.setConnectTimeout(6_000);
            conn.setReadTimeout(6_000);
            conn.setInstanceFollowRedirects(true);
            conn.setRequestProperty("User-Agent", "RadioSphere/Alarm (Android)");
            BufferedReader reader = new BufferedReader(new InputStreamReader(conn.getInputStream()));
            String line;
            int count = 0;
            while ((line = reader.readLine()) != null && count++ < 200) {
                line = line.trim();
                if (isPls) {
                    if (line.toLowerCase().startsWith("file")) {
                        int eq = line.indexOf('=');
                        if (eq > 0) {
                            String candidate = line.substring(eq + 1).trim();
                            if (candidate.startsWith("http")) { reader.close(); return candidate; }
                        }
                    }
                } else if (line.startsWith("http")) {
                    reader.close();
                    return line;
                }
            }
            reader.close();
        } catch (Exception e) {
            Log.w(TAG, "Playlist not resolved, using the link as is: " + e.getMessage());
        } finally {
            if (conn != null) conn.disconnect();
        }
        return urlStr;
    }
}
