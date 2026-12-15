package com.fhm.radiosphere;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * AlarmPlugin — Radio alarm (Premium), Capacitor bridge.
 *
 * JS side: src/plugins/AlarmPlugin.ts (single registration).
 * Stores the alarm settings and the translated notification labels in SharedPreferences
 * so AlarmReceiver / AlarmService work with the app closed, then arms AlarmManager.
 *
 * Register in MainActivity: registerPlugin(AlarmPlugin.class);
 */
@CapacitorPlugin(name = "AlarmPlugin")
public class AlarmPlugin extends Plugin {

    private static AlarmPlugin activeInstance;

    @Override
    public void load() {
        activeInstance = this;
    }

    /** Called by AlarmService so the open app can show or hide its ringing banner. */
    public static void notifyRinging(boolean ringing, boolean fallback) {
        AlarmPlugin plugin = activeInstance;
        if (plugin == null) return;
        try {
            JSObject data = new JSObject();
            data.put("ringing", ringing);
            data.put("fallback", fallback);
            plugin.notifyListeners("alarmRinging", data);
        } catch (Exception ignored) { }
    }

    @PluginMethod
    public void schedule(PluginCall call) {
        Context ctx = getContext();
        String streamUrl = call.getString("streamUrl", "");
        if (streamUrl == null || streamUrl.isEmpty()) {
            call.reject("streamUrl is required");
            return;
        }
        SharedPreferences.Editor ed = AlarmReceiver.prefs(ctx).edit();
        ed.putBoolean(AlarmReceiver.KEY_ENABLED, true);
        writeSettings(call, ed, streamUrl);
        ed.apply();

        long triggerAt = AlarmReceiver.arm(ctx);
        boolean scheduled = triggerAt > 0L;
        if (!scheduled) {
            // Android refused (permission "Alarms & reminders" missing): nothing is armed.
            AlarmReceiver.prefs(ctx).edit().putBoolean(AlarmReceiver.KEY_ENABLED, false).apply();
            AlarmWidgetProvider.updateWidgets(ctx);
        }
        JSObject ret = new JSObject();
        ret.put("scheduled", scheduled);
        ret.put("triggerAt", scheduled ? triggerAt : 0L);
        call.resolve(ret);
    }

    /** Saves edits made while the alarm is off, without arming anything. */
    @PluginMethod
    public void saveSettings(PluginCall call) {
        String streamUrl = call.getString("streamUrl", "");
        if (streamUrl == null || streamUrl.isEmpty()) {
            call.reject("streamUrl is required");
            return;
        }
        SharedPreferences.Editor ed = AlarmReceiver.prefs(getContext()).edit();
        writeSettings(call, ed, streamUrl);
        ed.apply();
        AlarmWidgetProvider.updateWidgets(getContext());
        call.resolve();
    }

    private void writeSettings(PluginCall call, SharedPreferences.Editor ed, String streamUrl) {
        ed.putInt(AlarmReceiver.KEY_HOUR, call.getInt("hour", 7));
        ed.putInt(AlarmReceiver.KEY_MINUTE, call.getInt("minute", 0));
        ed.putString(AlarmReceiver.KEY_DAYS, call.getString("days", ""));
        ed.putString(AlarmReceiver.KEY_STATION_ID, call.getString("stationId", ""));
        ed.putString(AlarmReceiver.KEY_NAME, call.getString("name", ""));
        ed.putString(AlarmReceiver.KEY_STREAM_URL, streamUrl);
        ed.putString(AlarmReceiver.KEY_LOGO, call.getString("logo", ""));
        ed.putInt(AlarmReceiver.KEY_FADE_SECONDS, call.getInt("fadeSeconds", 60));
        ed.putInt(AlarmReceiver.KEY_SNOOZE_MINUTES, call.getInt("snoozeMinutes", 9));
        ed.putString(AlarmReceiver.KEY_LABEL_TITLE, call.getString("labelTitle", "Radio alarm"));
        ed.putString(AlarmReceiver.KEY_LABEL_STOP, call.getString("labelStop", "Stop"));
        ed.putString(AlarmReceiver.KEY_LABEL_SNOOZE, call.getString("labelSnooze", "Snooze"));
        ed.putString(AlarmReceiver.KEY_LABEL_FALLBACK, call.getString("labelFallback", "Radio unavailable"));
    }

    /** Keeps the home-screen widget's language and Premium lock in sync with the app. */
    @PluginMethod
    public void syncWidget(PluginCall call) {
        Context ctx = getContext();
        boolean premium = Boolean.TRUE.equals(call.getBoolean("premium", false));
        SharedPreferences.Editor ed = AlarmReceiver.prefs(ctx).edit();
        ed.putBoolean(AlarmReceiver.KEY_PREMIUM, premium);
        ed.putString(AlarmReceiver.KEY_LABEL_TITLE, call.getString("labelTitle", "Radio alarm"));
        ed.putString(AlarmReceiver.KEY_LABEL_ON, call.getString("labelOn", "On"));
        ed.putString(AlarmReceiver.KEY_LABEL_OFF, call.getString("labelOff", "Off"));
        ed.putString(AlarmReceiver.KEY_LABEL_ONCE, call.getString("labelOnce", "One time"));
        ed.putString(AlarmReceiver.KEY_LABEL_EVERY_DAY, call.getString("labelEveryDay", "Every day"));
        ed.putString(AlarmReceiver.KEY_LABEL_DAYS, call.getString("labelDays", "Mon,Tue,Wed,Thu,Fri,Sat,Sun"));
        ed.apply();
        // Premium lost: no native alarm may remain armed behind the app's back.
        if (!premium) {
            AlarmReceiver.cancelAll(ctx);
            sendToService(AlarmService.ACTION_STOP);
        } else {
            AlarmWidgetProvider.updateWidgets(ctx);
        }
        call.resolve();
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        AlarmReceiver.cancelAll(getContext());
        call.resolve();
    }

    @PluginMethod
    public void getState(PluginCall call) {
        Context ctx = getContext();
        SharedPreferences prefs = AlarmReceiver.prefs(ctx);
        JSObject ret = new JSObject();
        ret.put("enabled", prefs.getBoolean(AlarmReceiver.KEY_ENABLED, false));
        ret.put("ringing", AlarmService.isRinging());
        ret.put("fallback", AlarmService.isFallback());
        ret.put("triggerAt", prefs.getLong(AlarmReceiver.KEY_TRIGGER_AT, 0L));
        ret.put("hour", prefs.getInt(AlarmReceiver.KEY_HOUR, 7));
        ret.put("minute", prefs.getInt(AlarmReceiver.KEY_MINUTE, 0));
        ret.put("days", prefs.getString(AlarmReceiver.KEY_DAYS, ""));
        ret.put("stationId", prefs.getString(AlarmReceiver.KEY_STATION_ID, ""));
        ret.put("name", prefs.getString(AlarmReceiver.KEY_NAME, ""));
        ret.put("streamUrl", prefs.getString(AlarmReceiver.KEY_STREAM_URL, ""));
        ret.put("logo", prefs.getString(AlarmReceiver.KEY_LOGO, ""));
        ret.put("canScheduleExact", AlarmReceiver.canScheduleExact(ctx));
        call.resolve(ret);
    }

    @PluginMethod
    public void openExactAlarmSettings(PluginCall call) {
        Context ctx = getContext();
        try {
            Intent intent;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                intent = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                    Uri.parse("package:" + ctx.getPackageName()));
            } else {
                intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.parse("package:" + ctx.getPackageName()));
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            try {
                Intent fallback = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.parse("package:" + ctx.getPackageName()));
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(fallback);
                call.resolve();
            } catch (Exception e2) {
                call.reject("Unable to open settings: " + e2.getMessage());
            }
        }
    }

    @PluginMethod
    public void stopRinging(PluginCall call) {
        sendToService(AlarmService.ACTION_STOP);
        call.resolve();
    }

    @PluginMethod
    public void snooze(PluginCall call) {
        sendToService(AlarmService.ACTION_SNOOZE);
        call.resolve();
    }

    private void sendToService(String action) {
        if (!AlarmService.isRinging()) return;
        try {
            Intent intent = new Intent(getContext(), AlarmService.class);
            intent.setAction(action);
            getContext().startService(intent);
        } catch (Exception ignored) { }
    }
}
