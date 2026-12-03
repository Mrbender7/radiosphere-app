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
     * Google TV text entry: opens an Android window holding a real text field, so the
     * television keyboard always appears (the WebView keyboard is unreliable on TV).
     * Resolves with { value, cancelled }.
     */
    @PluginMethod
    public void promptText(final PluginCall call) {
        final String value = call.getString("value", "");
        final String hint = call.getString("hint", "");
        final boolean password = Boolean.TRUE.equals(call.getBoolean("password", false));
        final boolean numeric = Boolean.TRUE.equals(call.getBoolean("numeric", false));
        final android.app.Activity activity = getActivity();
        if (activity == null) {
            call.reject("No screen to show the entry window", "NO_ACTIVITY");
            return;
        }
        activity.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    final boolean[] answered = { false };
                    final android.widget.EditText input = new android.widget.EditText(activity);
                    int type = numeric ? android.text.InputType.TYPE_CLASS_NUMBER : android.text.InputType.TYPE_CLASS_TEXT;
                    if (password) {
                        type |= numeric ? android.text.InputType.TYPE_NUMBER_VARIATION_PASSWORD
                                : android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD;
                    }
                    input.setInputType(type);
                    input.setSingleLine(true);
                    input.setImeOptions(android.view.inputmethod.EditorInfo.IME_ACTION_DONE
                            | android.view.inputmethod.EditorInfo.IME_FLAG_NO_FULLSCREEN);
                    input.setText(value == null ? "" : value);
                    input.setSelection(input.getText().length());

                    int pad = (int) (20 * activity.getResources().getDisplayMetrics().density);
                    android.widget.FrameLayout box = new android.widget.FrameLayout(activity);
                    box.setPadding(pad, pad / 2, pad, 0);
                    box.addView(input, new android.widget.FrameLayout.LayoutParams(
                            android.view.ViewGroup.LayoutParams.MATCH_PARENT,
                            android.view.ViewGroup.LayoutParams.WRAP_CONTENT));

                    android.app.AlertDialog.Builder builder = new android.app.AlertDialog.Builder(
                            activity, android.R.style.Theme_DeviceDefault_Dialog_Alert);
                    if (hint != null && hint.length() > 0) builder.setTitle(hint);
                    builder.setView(box);
                    builder.setPositiveButton(android.R.string.ok, new android.content.DialogInterface.OnClickListener() {
                        @Override
                        public void onClick(android.content.DialogInterface d, int which) {
                            if (answered[0]) return;
                            answered[0] = true;
                            resolveTextEntry(call, input.getText().toString(), false);
                        }
                    });
                    builder.setNegativeButton(android.R.string.cancel, null);
                    final android.app.AlertDialog dialog = builder.create();

                    // Back, Cancel or a tap outside: nothing changes
                    dialog.setOnDismissListener(new android.content.DialogInterface.OnDismissListener() {
                        @Override
                        public void onDismiss(android.content.DialogInterface d) {
                            if (answered[0]) return;
                            answered[0] = true;
                            resolveTextEntry(call, null, true);
                        }
                    });
                    // The keyboard's own validation key
                    input.setOnEditorActionListener(new android.widget.TextView.OnEditorActionListener() {
                        @Override
                        public boolean onEditorAction(android.widget.TextView v, int actionId, android.view.KeyEvent event) {
                            boolean enterKey = event != null
                                    && event.getKeyCode() == android.view.KeyEvent.KEYCODE_ENTER
                                    && event.getAction() == android.view.KeyEvent.ACTION_DOWN;
                            if (actionId != android.view.inputmethod.EditorInfo.IME_ACTION_DONE && !enterKey) return false;
                            if (!answered[0]) {
                                answered[0] = true;
                                resolveTextEntry(call, input.getText().toString(), false);
                            }
                            dialog.dismiss();
                            return true;
                        }
                    });

                    // OK on the window's text field opens the keyboard if it is still closed
                    input.setOnKeyListener(new android.view.View.OnKeyListener() {
                        @Override
                        public boolean onKey(android.view.View v, int keyCode, android.view.KeyEvent event) {
                            if (event.getAction() == android.view.KeyEvent.ACTION_UP
                                    && (keyCode == android.view.KeyEvent.KEYCODE_DPAD_CENTER
                                    || keyCode == android.view.KeyEvent.KEYCODE_ENTER)) {
                                showEntryKeyboard(activity, dialog, input);
                            }
                            return false;
                        }
                    });

                    android.view.Window window = dialog.getWindow();
                    if (window != null) {
                        window.setSoftInputMode(android.view.WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE
                                | android.view.WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
                    }
                    // The keyboard is asked for only once the window has taken over the screen
                    dialog.setOnShowListener(new android.content.DialogInterface.OnShowListener() {
                        @Override
                        public void onShow(android.content.DialogInterface d) {
                            input.requestFocus();
                            if (input.hasWindowFocus()) {
                                showEntryKeyboard(activity, dialog, input);
                            } else {
                                input.getViewTreeObserver().addOnWindowFocusChangeListener(
                                        new android.view.ViewTreeObserver.OnWindowFocusChangeListener() {
                                            @Override
                                            public void onWindowFocusChanged(boolean hasFocus) {
                                                if (!hasFocus) return;
                                                input.getViewTreeObserver().removeOnWindowFocusChangeListener(this);
                                                showEntryKeyboard(activity, dialog, input);
                                            }
                                        });
                            }
                            // Second attempt: some televisions ignore the first request
                            input.postDelayed(new Runnable() {
                                @Override
                                public void run() {
                                    showEntryKeyboard(activity, dialog, input);
                                }
                            }, 250);
                        }
                    });
                    dialog.show();
                } catch (Exception e) {
                    String reason = e.getClass().getSimpleName();
                    call.reject("Entry window failed: " + reason, "ENTRY_FAILED");
                }
            }
        });
    }

    /** Shows the television keyboard for the entry window, as Android recommends (API 30+ first). */
    private static void showEntryKeyboard(android.app.Activity activity, android.app.Dialog dialog,
                                          android.widget.EditText input) {
        try {
            if (!dialog.isShowing()) return;
            input.requestFocus();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                android.view.Window window = dialog.getWindow();
                android.view.WindowInsetsController controller = window != null ? window.getInsetsController() : null;
                if (controller != null) controller.show(android.view.WindowInsets.Type.ime());
            }
            android.view.inputmethod.InputMethodManager imm = (android.view.inputmethod.InputMethodManager)
                    activity.getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm != null) imm.showSoftInput(input, 0);
        } catch (Exception ignored) {
        }
    }

    private void resolveTextEntry(PluginCall call, String value, boolean cancelled) {
        com.getcapacitor.JSObject ret = new com.getcapacitor.JSObject();
        if (value != null) ret.put("value", value);
        ret.put("cancelled", cancelled);
        try {
            call.resolve(ret);
        } catch (Exception ignored) {
        }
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
