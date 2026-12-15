package com.fhm.radiosphere;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.widget.RemoteViews;
import org.json.JSONObject;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Home-screen playback widget. The service owns state; this class only renders and relays taps. */
public class RadioWidgetProvider extends AppWidgetProvider {
    private static final String PREFS = "RadioWidgetPrefs";
    private static final String KEY_NAME = "name";
    private static final String KEY_PLAYING = "playing";
    private static final String KEY_ARTWORK = "artwork";
    private static final String ACTION_TOGGLE = "com.fhm.radiosphere.WIDGET_TOGGLE_PLAYBACK";
    private static volatile Bitmap cachedArtwork;
    private static volatile String cachedArtworkUrl = "";
    public static final String EXTRA_WIDGET_ACTION = "radio_widget_action";
    public static final String ACTION_TOGGLE_PLAYBACK = "toggle_playback";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        renderAll(context);
        String artwork = prefs(context).getString(KEY_ARTWORK, "");
        if (artwork != null && !artwork.isEmpty()) {
            final String url = artwork.replace("http://", "https://");
            if (cachedArtwork != null && !cachedArtwork.isRecycled() && url.equals(cachedArtworkUrl)) return;
            new Thread(() -> {
                Bitmap bitmap = downloadBitmap(url);
                if (bitmap != null && url.equals(prefs(context).getString(KEY_ARTWORK, ""))) {
                    cachedArtwork = bitmap;
                    cachedArtworkUrl = url;
                    renderAll(context);
                }
            }).start();
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent != null && ACTION_TOGGLE.equals(intent.getAction())) {
            // Compatibility with a widget whose launcher still holds the old broadcast intent.
            // Never infer page readiness from a surviving Java plugin instance.
            launchApp(context, ACTION_TOGGLE_PLAYBACK);
            return;
        }
        super.onReceive(context, intent);
    }

    /** Called by RadioBrowserService whenever the unified notification changes. */
    public static void updateWidget(Context context, String name, boolean isPlaying, Bitmap artwork) {
        SharedPreferences.Editor ed = prefs(context).edit()
            .putString(KEY_NAME, name != null ? name : "Radio Sphere")
            .putBoolean(KEY_PLAYING, isPlaying);
        String artworkUrl = lastStationArtwork(context).replace("http://", "https://");
        ed.putString(KEY_ARTWORK, artworkUrl);
        ed.apply();
        if (!artworkUrl.equals(cachedArtworkUrl)) {
            cachedArtwork = null;
            cachedArtworkUrl = artworkUrl;
        }
        if (artwork != null) {
            cachedArtwork = artwork;
            cachedArtworkUrl = artworkUrl;
        }
        renderAll(context);
    }

    private static void renderAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, RadioWidgetProvider.class));
        for (int id : ids) render(context, manager, id);
    }

    private static void render(Context context, AppWidgetManager manager, int id) {
        SharedPreferences saved = prefs(context);
        String name = saved.getString(KEY_NAME, "");
        if (name == null || name.isEmpty()) name = lastStationName(context);
        boolean playing = saved.getBoolean(KEY_PLAYING, false);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_layout);
        views.setTextViewText(R.id.widget_title, name);
        views.setImageViewResource(R.id.widget_play_pause,
            playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play);
        views.setContentDescription(R.id.widget_play_pause, playing ? "Pause" : "Play");
        if (cachedArtwork != null) views.setImageViewBitmap(R.id.widget_background, cachedArtwork);
        else views.setImageViewResource(R.id.widget_background, R.drawable.station_placeholder);

        Intent open = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (open != null) {
            open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            // Direct activity PendingIntent: no broadcast-to-activity trampoline on Android 12+.
            // The same one-shot command works with a live, suspended or recreated WebView.
            Intent toggle = new Intent(open);
            toggle.putExtra(EXTRA_WIDGET_ACTION, ACTION_TOGGLE_PLAYBACK);
            PendingIntent togglePi = PendingIntent.getActivity(context, 1101, toggle,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            views.setOnClickPendingIntent(R.id.widget_play_pause, togglePi);
            PendingIntent openPi = PendingIntent.getActivity(context, 1102, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            views.setOnClickPendingIntent(R.id.widget_background, openPi);
            views.setOnClickPendingIntent(R.id.widget_title, openPi);
        }
        manager.updateAppWidget(id, views);
    }

    private static void launchApp(Context context, String action) {
        Intent open = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (open == null) return;
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        open.putExtra(EXTRA_WIDGET_ACTION, action);
        context.startActivity(open);
    }

    private static SharedPreferences prefs(Context context) {
        return context.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static JSONObject lastStation(Context context) {
        try {
            String json = context.getSharedPreferences("RadioAutoPrefs", Context.MODE_PRIVATE)
                .getString("last_station_json", "");
            return json == null || json.isEmpty() ? null : new JSONObject(json);
        } catch (Exception ignored) {
            return null;
        }
    }

    private static String lastStationName(Context context) {
        JSONObject station = lastStation(context);
        return station != null ? station.optString("name", "Radio Sphere") : "Radio Sphere";
    }

    private static String lastStationArtwork(Context context) {
        JSONObject station = lastStation(context);
        return station != null ? station.optString("logo", "") : "";
    }

    private static Bitmap downloadBitmap(String url) {
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) new URL(url).openConnection();
            connection.setConnectTimeout(5000);
            connection.setReadTimeout(5000);
            connection.setInstanceFollowRedirects(true);
            if (connection.getResponseCode() != 200) return null;
            if (connection.getContentLength() > 2 * 1024 * 1024) return null;
            byte[] data;
            try (InputStream input = connection.getInputStream()) {
                java.io.ByteArrayOutputStream buffer = new java.io.ByteArrayOutputStream(16 * 1024);
                byte[] chunk = new byte[8 * 1024];
                int read;
                int total = 0;
                while ((read = input.read(chunk)) != -1) {
                    total += read;
                    if (total > 2 * 1024 * 1024) return null;
                    buffer.write(chunk, 0, read);
                }
                data = buffer.toByteArray();
            }
            if (data.length == 0) return null;
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(data, 0, data.length, bounds);
            if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null;
            int largest = Math.max(bounds.outWidth, bounds.outHeight);
            int sample = 1;
            while (largest / (sample * 2) >= 512) sample *= 2;
            BitmapFactory.Options options = new BitmapFactory.Options();
            options.inSampleSize = sample;
            options.inPreferredConfig = Bitmap.Config.RGB_565;
            return BitmapFactory.decodeByteArray(data, 0, data.length, options);
        } catch (OutOfMemoryError ignored) {
            return null;
        } catch (Exception ignored) {
            return null;
        } finally {
            if (connection != null) connection.disconnect();
        }
    }
}
