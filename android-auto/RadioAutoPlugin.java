package com.fhm.radiosphere;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * RadioAutoPlugin — Native Capacitor plugin (Android side).
 *
 * Receives favorites, recents, and playback state from the WebView
 * and stores them in SharedPreferences so RadioBrowserService can read them.
 *
 * v1.1.3: Added stopService() method + notifyJsToToggle in onPlay/onPause.
 */
@CapacitorPlugin(name = "RadioAutoPlugin")
public class RadioAutoPlugin extends Plugin {

    private static RadioAutoPlugin activeInstance;
    private static final String PREFS_NAME = "RadioAutoPrefs";
    private static final String KEY_FAVORITES = "favorites_json";
    private static final String KEY_ALL_FAVORITES = "all_favorites_json";
    private static final String KEY_RECENTS = "recents_json";
    private static final String KEY_PLAYBACK_STATE = "playback_state_json";
    private static final String KEY_DISCOVERIES_COUNTRY = "discoveries_country";
    public static RadioAutoPlugin getActiveInstance() {
        return activeInstance;
    }

    /** Detected once: only televisions relay the remote's OK key to the page. */
    private boolean tvDevice = false;

    @Override
    public void load() {
        activeInstance = this;
        tvDevice = detectTv();
    }

    @Override
    protected void handleOnDestroy() {
        // Do not leave a stale instance behind: a widget tap after the activity died must
        // reopen the app instead of sending mediaToggle to a WebView that no longer exists.
        if (activeInstance == this) activeInstance = null;
    }

    /**
     * Google TV: called by MainActivity.dispatchKeyEvent for every OK press, before the WebView.
     * Some TV WebViews never pass OK on a text field to the page, so the page also gets it here.
     * The key itself is never consumed.
     */
    public static void onRemoteOk() {
        RadioAutoPlugin plugin = activeInstance;
        if (plugin == null || !plugin.tvDevice) return;
        try {
            plugin.notifyListeners("tvOk", new com.getcapacitor.JSObject());
        } catch (Exception ignored) {
        }
    }

    private SharedPreferences getPrefs() {
        return getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    /**
     * Called by MediaToggleReceiver when user taps Play/Pause on notification.
     * Emits a JS event that PlayerContext listens for.
     */
    public void notifyToggleFromNotification() {
        notifyListeners("mediaToggle", new com.getcapacitor.JSObject());
    }

    /**
     * v2.5.3: Called by RadioBrowserService to emit events to JS from outside the plugin.
     * Needed because notifyListeners is protected.
     */
    public void notifyListenersExternal(String eventName, com.getcapacitor.JSObject data) {
        notifyListeners(eventName, data);
    }

    /**
     * Google TV text entry: tells the page whether the television keyboard is on screen, so a
     * TV test shows a coded message when it closed by itself. Read only: the keyboard is never
     * requested from here, because that request closed the one the WebView had just opened.
     */
    @PluginMethod
    public void getKeyboardState(final PluginCall call) {
        final android.app.Activity activity = getActivity();
        if (activity == null || getBridge() == null || getBridge().getWebView() == null) {
            call.reject("No screen to read the keyboard on", "NO_ACTIVITY");
            return;
        }
        activity.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                com.getcapacitor.JSObject ret = new com.getcapacitor.JSObject();
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                        android.view.WindowInsets insets = getBridge().getWebView().getRootWindowInsets();
                        if (insets == null) ret.put("visible", org.json.JSONObject.NULL);
                        else ret.put("visible", insets.isVisible(android.view.WindowInsets.Type.ime()));
                    } else {
                        ret.put("visible", org.json.JSONObject.NULL);
                    }
                    android.util.Log.d("RadioSphereTvKb", "keyboard visible=" + ret.opt("visible"));
                    call.resolve(ret);
                } catch (Exception e) {
                    call.reject("Keyboard state failed: " + e.getClass().getSimpleName(), "KB_STATE_FAILED");
                }
            }
        });
    }

    /** Tells the web side whether this device is a television (Google TV / Android TV). */
    @PluginMethod
    public void getDeviceInfo(PluginCall call) {
        com.getcapacitor.JSObject ret = new com.getcapacitor.JSObject();
        ret.put("isTv", detectTv());
        call.resolve(ret);
    }

    private boolean detectTv() {
        boolean tv = false;
        try {
            Context ctx = getContext();
            android.app.UiModeManager ui = (android.app.UiModeManager) ctx.getSystemService(Context.UI_MODE_SERVICE);
            if (ui != null && ui.getCurrentModeType() == android.content.res.Configuration.UI_MODE_TYPE_TELEVISION) {
                tv = true;
            }
            android.content.pm.PackageManager pm = ctx.getPackageManager();
            if (pm.hasSystemFeature("android.software.leanback") || pm.hasSystemFeature("android.software.leanback_only")) {
                tv = true;
            }
        } catch (Exception ignored) {
        }
        return tv;
    }

    @PluginMethod
    public void syncFavorites(PluginCall call) {
        String stations = call.getString("stations", "[]");
        getPrefs().edit().putString(KEY_FAVORITES, stations).apply();
        RadioBrowserService.updateFavorites(stations);
        call.resolve();
    }

    @PluginMethod
    public void syncAllFavorites(PluginCall call) {
        String stations = call.getString("stations", "[]");
        getPrefs().edit().putString(KEY_ALL_FAVORITES, stations).apply();
        RadioBrowserService.updateAllFavorites(stations);
        call.resolve();
    }

    /**
     * v1.4.x: Tell the native service to play a station directly via ExoPlayer.
     * Used by JS when Android Auto is connected so the WebView <audio> doesn't
     * fight ExoPlayer for AudioFocus.
     */
    @PluginMethod
    public void playStationNative(PluginCall call) {
        String stationId = call.getString("stationId", "");
        String name = call.getString("name", "");
        String logo = call.getString("logo", "");
        String streamUrl = call.getString("streamUrl", "");
        String country = call.getString("country", "");
        String tags = call.getString("tags", "");
        if (streamUrl == null || streamUrl.isEmpty()) {
            call.reject("Missing streamUrl");
            return;
        }
        Context ctx = getContext();
        Intent serviceIntent = new Intent(ctx, RadioBrowserService.class);
        serviceIntent.setAction(RadioBrowserService.ACTION_PLAY_STATION);
        serviceIntent.putExtra("station_id", stationId);
        serviceIntent.putExtra("station_name", name);
        serviceIntent.putExtra("station_logo", logo);
        serviceIntent.putExtra("stream_url", streamUrl);
        serviceIntent.putExtra("station_country", country);
        serviceIntent.putExtra("station_tags", tags);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            ctx.startForegroundService(serviceIntent);
        } else {
            ctx.startService(serviceIntent);
        }
        call.resolve();
    }

    /** v1.7.8: lets a page opened after the car connected know that the car drives the sound. */
    @PluginMethod
    public void getCarState(PluginCall call) {
        com.getcapacitor.JSObject ret = new com.getcapacitor.JSObject();
        ret.put("connected", RadioBrowserService.isAndroidAutoConnected());
        call.resolve(ret);
    }

    /** MainActivity.onNewIntent: deliver a widget tap to an already running page. */
    public static void onWidgetIntent(Intent intent) {
        if (intent == null) return;
        String action = intent.getStringExtra(RadioWidgetProvider.EXTRA_WIDGET_ACTION);
        if (action == null || action.isEmpty()) return;
        RadioAutoPlugin plugin = activeInstance;
        // Too early: leave the extra on the activity so consumeWidgetAction() can read it.
        if (plugin == null) return;
        intent.removeExtra(RadioWidgetProvider.EXTRA_WIDGET_ACTION);
        com.getcapacitor.JSObject data = plugin.widgetLaunchData(action);
        // A plugin instance is not proof that the page has installed its listener yet.
        plugin.notifyListeners("widgetAction", data, true);
    }

    /**
     * One-shot action left by a home-screen widget when the WebView had to be opened.
     * Removing the extra immediately prevents a second playback after a rotation or resume.
     */
    @PluginMethod
    public void consumeWidgetAction(PluginCall call) {
        String action = "";
        if (getActivity() != null) {
            Intent launch = getActivity().getIntent();
            action = launch.getStringExtra(RadioWidgetProvider.EXTRA_WIDGET_ACTION);
            if (action == null) action = "";
            if (!action.isEmpty()) launch.removeExtra(RadioWidgetProvider.EXTRA_WIDGET_ACTION);
        }
        call.resolve(widgetLaunchData(action));
    }

    /** Identical station payload for cold consume and warm onNewIntent delivery. */
    private com.getcapacitor.JSObject widgetLaunchData(String action) {
        com.getcapacitor.JSObject ret = new com.getcapacitor.JSObject();
        ret.put("action", action);
        if (RadioWidgetProvider.ACTION_TOGGLE_PLAYBACK.equals(action)) {
            try {
                String json = getPrefs().getString("last_station_json", "");
                org.json.JSONObject station = json.isEmpty() ? new org.json.JSONObject() : new org.json.JSONObject(json);
                // Migration fallback for installations with only the old playback snapshot.
                if (station.optString("streamUrl", "").isEmpty()) {
                    station = new org.json.JSONObject(getPrefs().getString(KEY_PLAYBACK_STATE, "{}"));
                }
                ret.put("stationId", station.optString("id", station.optString("stationId", "")));
                ret.put("name", station.optString("name", ""));
                ret.put("streamUrl", station.optString("streamUrl", ""));
                ret.put("logo", station.optString("logo", ""));
                ret.put("country", station.optString("country", ""));
                ret.put("tags", station.optString("tags", ""));
            } catch (Exception ignored) { }
        }
        return ret;
    }

    /**
     * v1.7.9: opens Podcast Sphere on a podcast. When the app is missing, or does not handle
     * the link yet, its Google Play page opens instead.
     */
    @PluginMethod
    public void openPodcastSphere(PluginCall call) {
        final String pkg = "com.fhm.podcastsphere";
        String url = call.getString("url", "");
        Context ctx = getContext();
        boolean opened = false;
        if (url != null && url.startsWith("podcastsphere://")) {
            try {
                Intent open = new Intent(Intent.ACTION_VIEW, android.net.Uri.parse(url));
                open.setPackage(pkg);
                open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(open);
                opened = true;
            } catch (Exception e) {
                opened = false;
            }
        }
        if (!opened) {
            try {
                Intent store = new Intent(Intent.ACTION_VIEW, android.net.Uri.parse("market://details?id=" + pkg));
                store.setPackage("com.android.vending");
                store.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(store);
            } catch (Exception e) {
                try {
                    Intent web = new Intent(Intent.ACTION_VIEW,
                            android.net.Uri.parse("https://play.google.com/store/apps/details?id=" + pkg));
                    web.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    ctx.startActivity(web);
                } catch (Exception ignored) {
                    call.reject("No app can open the Google Play page");
                    return;
                }
            }
        }
        com.getcapacitor.JSObject ret = new com.getcapacitor.JSObject();
        ret.put("opened", opened);
        call.resolve(ret);
    }

    @PluginMethod
    public void syncRecents(PluginCall call) {
        String stations = call.getString("stations", "[]");
        getPrefs().edit().putString(KEY_RECENTS, stations).apply();
        RadioBrowserService.updateRecents(stations);
        call.resolve();
    }

    /**
     * v1.3.2: Persist the country used for the Android Auto "Découvertes" menu
     * and notify the running service so the node refreshes immediately.
     */
    @PluginMethod
    public void setDiscoveriesCountry(PluginCall call) {
        String country = call.getString("country", "");
        getPrefs().edit().putString(KEY_DISCOVERIES_COUNTRY, country == null ? "" : country).apply();
        RadioBrowserService.updateDiscoveries();
        call.resolve();
    }

    @PluginMethod
    public void clearAppData(PluginCall call) {
        try {
            getPrefs().edit()
                .remove(KEY_FAVORITES)
                .remove(KEY_RECENTS)
                .remove(KEY_PLAYBACK_STATE)
                .remove(KEY_DISCOVERIES_COUNTRY)
                .apply();

            Context ctx = getContext();
            try {
                ctx.stopService(new Intent(ctx, RadioBrowserService.class));
            } catch (Exception ignored) {
                // Service may not be running
            }

            call.resolve();
        } catch (Exception e) {
            call.reject("Failed to clear app data", e);
        }
    }

    @PluginMethod
    public void notifyPlaybackState(PluginCall call) {
        String stationId = call.getString("stationId", "");
        String name = call.getString("name", "");
        String logo = call.getString("logo", "");
        String streamUrl = call.getString("streamUrl", "");
        Boolean isPlaying = call.getBoolean("isPlaying", false);
        String tags = call.getString("tags", "");
        String country = call.getString("country", "");

        // Save to SharedPreferences (for Android Auto)
        String json = "{"
            + "\"stationId\":\"" + stationId + "\","
            + "\"name\":\"" + name.replace("\"", "\\\"") + "\","
            + "\"logo\":\"" + logo + "\","
            + "\"streamUrl\":\"" + streamUrl + "\","
            + "\"isPlaying\":" + isPlaying + ","
            + "\"tags\":\"" + tags.replace("\"", "\\\"") + "\","
            + "\"country\":\"" + country.replace("\"", "\\\"") + "\""
            + "}";
        getPrefs().edit().putString(KEY_PLAYBACK_STATE, json).apply();

        // Persist at the bridge boundary, not only after the asynchronous service update.
        // JSONObject preserves quotes/backslashes in names and signed stream URLs.
        if (!streamUrl.isEmpty() && !name.isEmpty()) {
            try {
                org.json.JSONObject station = new org.json.JSONObject();
                station.put("id", stationId);
                station.put("name", name);
                station.put("logo", logo);
                station.put("streamUrl", streamUrl);
                station.put("country", country);
                station.put("tags", tags);
                getPrefs().edit().putString("last_station_json", station.toString()).apply();
            } catch (org.json.JSONException e) {
                android.util.Log.w("RadioSphereWidget", "Could not save the last station", e);
            }
        }

        // Start or update RadioBrowserService for unified notification
        Context ctx = getContext();
        Intent serviceIntent = new Intent(ctx, RadioBrowserService.class);
        serviceIntent.setAction(RadioBrowserService.ACTION_UPDATE);
        serviceIntent.putExtra("station_id", stationId);
        serviceIntent.putExtra("station_name", name);
        serviceIntent.putExtra("station_logo", logo);
        serviceIntent.putExtra("stream_url", streamUrl);
        serviceIntent.putExtra("station_country", country);
        serviceIntent.putExtra("station_tags", tags);
        serviceIntent.putExtra("is_playing", isPlaying);

        if (isPlaying) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                ctx.startForegroundService(serviceIntent);
            } else {
                ctx.startService(serviceIntent);
            }
        } else {
            // Update notification to show paused state (don't stop service yet)
            try {
                ctx.startService(serviceIntent);
            } catch (Exception e) {
                // Service not running, ignore
            }
        }

        call.resolve();
    }

    /**
     * Switches the reading of the song title sent by the station on or off
     * (user setting, or TimeBack Machine listening in the past).
     */
    @PluginMethod
    public void setNowPlayingEnabled(PluginCall call) {
        Boolean enabled = call.getBoolean("enabled", true);
        RadioBrowserService.setNowPlayingEnabled(enabled == null || enabled);
        call.resolve();
    }

    /**
     * v1.1.3: Stop the RadioBrowserService cleanly from JS
     */
    @PluginMethod
    public void stopService(PluginCall call) {
        Context ctx = getContext();
        Intent serviceIntent = new Intent(ctx, RadioBrowserService.class);
        serviceIntent.setAction(RadioBrowserService.ACTION_STOP);
        try {
            ctx.startService(serviceIntent);
        } catch (Exception e) {
            // Service not running, ignore
        }
        call.resolve();
    }
}
