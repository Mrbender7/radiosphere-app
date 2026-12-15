package com.fhm.radiosphere;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.util.Log;
import androidx.core.content.ContextCompat;
import java.util.Calendar;

/**
 * AlarmReceiver — Radio alarm (Premium).
 *
 * Fired by AlarmManager.setAlarmClock() at the alarm time, even when the app is closed
 * and the phone is in Doze. Starts AlarmService (foreground, mediaPlayback) which plays
 * the station. Also hosts the scheduling helpers shared by AlarmPlugin, AlarmService
 * and AlarmBootReceiver, so the next occurrence is armed without the WebView.
 *
 * The alarm settings live in SharedPreferences "RadioAlarmPrefs" (written by AlarmPlugin).
 * Days use JavaScript numbering in a CSV string: 0 = Sunday ... 6 = Saturday; empty = one-shot.
 */
public class AlarmReceiver extends BroadcastReceiver {

    private static final String TAG = "RadioAlarm";

    public static final String PREFS = "RadioAlarmPrefs";
    public static final String KEY_ENABLED = "enabled";
    public static final String KEY_HOUR = "hour";
    public static final String KEY_MINUTE = "minute";
    public static final String KEY_DAYS = "days";
    public static final String KEY_STATION_ID = "station_id";
    public static final String KEY_NAME = "name";
    public static final String KEY_STREAM_URL = "stream_url";
    public static final String KEY_LOGO = "logo";
    public static final String KEY_FADE_SECONDS = "fade_seconds";
    public static final String KEY_SNOOZE_MINUTES = "snooze_minutes";
    public static final String KEY_LABEL_TITLE = "label_title";
    public static final String KEY_LABEL_STOP = "label_stop";
    public static final String KEY_LABEL_SNOOZE = "label_snooze";
    public static final String KEY_LABEL_FALLBACK = "label_fallback";
    public static final String KEY_LABEL_ON = "label_on";
    public static final String KEY_LABEL_OFF = "label_off";
    public static final String KEY_LABEL_ONCE = "label_once";
    public static final String KEY_LABEL_EVERY_DAY = "label_every_day";
    /** Short day labels in Monday-first order, supplied by the app's active language. */
    public static final String KEY_LABEL_DAYS = "label_days";
    /** Mirrored from PremiumContext through AlarmContext; the widget fails closed without it. */
    public static final String KEY_PREMIUM = "premium";
    public static final String KEY_TRIGGER_AT = "trigger_at";

    public static final String ACTION_FIRE = "com.fhm.radiosphere.ALARM_FIRE";
    public static final String EXTRA_SNOOZE = "snooze";

    private static final int REQ_MAIN = 7001;
    private static final int REQ_SNOOZE = 7002;
    private static final int REQ_SHOW = 7003;

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || !ACTION_FIRE.equals(intent.getAction())) return;
        boolean isSnooze = intent.getBooleanExtra(EXTRA_SNOOZE, false);
        SharedPreferences prefs = prefs(context);
        Log.d(TAG, "Alarm fired (snooze=" + isSnooze + ")");

        if (!isSnooze) {
            String days = prefs.getString(KEY_DAYS, "");
            if (days == null || days.trim().isEmpty()) {
                // One-shot alarm: it has now been used.
                prefs.edit().putBoolean(KEY_ENABLED, false).putLong(KEY_TRIGGER_AT, 0L).apply();
                AlarmWidgetProvider.updateWidgets(context);
            } else {
                // Repeating alarm: arm the next occurrence right away.
                arm(context);
            }
        }

        Intent service = new Intent(context, AlarmService.class);
        service.setAction(AlarmService.ACTION_START);
        try {
            ContextCompat.startForegroundService(context, service);
        } catch (Exception e) {
            Log.e(TAG, "Unable to start AlarmService: " + e.getMessage());
        }
    }

    public static SharedPreferences prefs(Context context) {
        return context.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** True when Android lets this app schedule exact alarms ("Alarms & reminders"). */
    public static boolean canScheduleExact(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true;
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        return am != null && am.canScheduleExactAlarms();
    }

    /**
     * Next ring strictly after nowMs, in device local time.
     * Mirrors nextAlarmTime() in src/lib/alarmSchedule.ts.
     */
    public static long computeNext(int hour, int minute, String daysCsv, long nowMs) {
        boolean[] allowed = new boolean[7];
        boolean any = false;
        if (daysCsv != null) {
            for (String part : daysCsv.split(",")) {
                try {
                    int d = Integer.parseInt(part.trim());
                    if (d >= 0 && d <= 6) { allowed[d] = true; any = true; }
                } catch (NumberFormatException ignored) { }
            }
        }
        for (int offset = 0; offset <= 7; offset++) {
            Calendar c = Calendar.getInstance();
            c.setTimeInMillis(nowMs);
            c.add(Calendar.DAY_OF_YEAR, offset);
            c.set(Calendar.HOUR_OF_DAY, hour);
            c.set(Calendar.MINUTE, minute);
            c.set(Calendar.SECOND, 0);
            c.set(Calendar.MILLISECOND, 0);
            if (c.getTimeInMillis() <= nowMs) continue;
            int jsDay = c.get(Calendar.DAY_OF_WEEK) - 1; // Calendar.SUNDAY == 1
            if (!any || allowed[jsDay]) return c.getTimeInMillis();
        }
        return nowMs + 24L * 60L * 60L * 1000L;
    }

    /**
     * Arms the next occurrence from the saved settings.
     * @return trigger time in epoch ms, 0 when the alarm is off, -1 when Android refused.
     */
    public static long arm(Context context) {
        SharedPreferences prefs = prefs(context);
        if (!prefs.getBoolean(KEY_ENABLED, false)) {
            cancelPending(context, REQ_MAIN, false);
            AlarmWidgetProvider.updateWidgets(context);
            return 0L;
        }
        long triggerAt = computeNext(
            prefs.getInt(KEY_HOUR, 7),
            prefs.getInt(KEY_MINUTE, 0),
            prefs.getString(KEY_DAYS, ""),
            System.currentTimeMillis());
        if (!setAlarm(context, triggerAt, REQ_MAIN, false)) {
            AlarmWidgetProvider.updateWidgets(context);
            return -1L;
        }
        prefs.edit().putLong(KEY_TRIGGER_AT, triggerAt).apply();
        AlarmWidgetProvider.updateWidgets(context);
        Log.d(TAG, "Alarm armed for " + triggerAt);
        return triggerAt;
    }

    /** Arms a snooze ring without touching the regular schedule. */
    public static boolean armSnooze(Context context, long triggerAt) {
        return setAlarm(context, triggerAt, REQ_SNOOZE, true);
    }

    /** Cancels the regular alarm and any pending snooze. */
    public static void cancelAll(Context context) {
        cancelPending(context, REQ_MAIN, false);
        cancelPending(context, REQ_SNOOZE, true);
        prefs(context).edit().putBoolean(KEY_ENABLED, false).putLong(KEY_TRIGGER_AT, 0L).apply();
        AlarmWidgetProvider.updateWidgets(context);
    }

    public static void cancelSnooze(Context context) {
        cancelPending(context, REQ_SNOOZE, true);
    }

    private static PendingIntent firePendingIntent(Context context, int requestCode, boolean snooze) {
        Intent intent = new Intent(context, AlarmReceiver.class);
        intent.setAction(ACTION_FIRE);
        intent.putExtra(EXTRA_SNOOZE, snooze);
        return PendingIntent.getBroadcast(context, requestCode, intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static boolean setAlarm(Context context, long triggerAt, int requestCode, boolean snooze) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return false;
        if (!canScheduleExact(context)) {
            Log.w(TAG, "Exact alarms not allowed by the user");
            return false;
        }
        try {
            Intent launch = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
            if (launch == null) launch = new Intent();
            PendingIntent show = PendingIntent.getActivity(context, REQ_SHOW, launch,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            // setAlarmClock: the API used by clock apps, exact and exempt from Doze.
            am.setAlarmClock(new AlarmManager.AlarmClockInfo(triggerAt, show),
                firePendingIntent(context, requestCode, snooze));
            return true;
        } catch (SecurityException e) {
            Log.w(TAG, "setAlarmClock refused: " + e.getMessage());
            return false;
        }
    }

    private static void cancelPending(Context context, int requestCode, boolean snooze) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        try {
            PendingIntent pi = firePendingIntent(context, requestCode, snooze);
            am.cancel(pi);
            pi.cancel();
        } catch (Exception ignored) { }
    }
}
