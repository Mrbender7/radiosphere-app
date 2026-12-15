package com.fhm.radiosphere;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.widget.RemoteViews;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/** Premium alarm home-screen widget. It uses AlarmReceiver's single native schedule. */
public class AlarmWidgetProvider extends AppWidgetProvider {
    private static final String ACTION_TOGGLE = "com.fhm.radiosphere.WIDGET_TOGGLE_ALARM";
    private static final String ACTION_OPEN = "com.fhm.radiosphere.WIDGET_OPEN_ALARM";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        updateWidgets(context);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();
        if (ACTION_OPEN.equals(action)) {
            openAlarmSettings(context);
            return;
        }
        if (!ACTION_TOGGLE.equals(action)) {
            super.onReceive(context, intent);
            return;
        }

        SharedPreferences prefs = AlarmReceiver.prefs(context);
        if (!prefs.getBoolean(AlarmReceiver.KEY_PREMIUM, false)) {
            openAlarmSettings(context);
            return;
        }
        if (prefs.getBoolean(AlarmReceiver.KEY_ENABLED, false)) {
            AlarmReceiver.cancelAll(context);
            if (AlarmService.isRinging()) {
                try {
                    Intent stop = new Intent(context, AlarmService.class).setAction(AlarmService.ACTION_STOP);
                    context.startService(stop);
                } catch (Exception ignored) { }
            }
            return;
        }
        String stream = prefs.getString(AlarmReceiver.KEY_STREAM_URL, "");
        if (stream == null || stream.isEmpty() || !AlarmReceiver.canScheduleExact(context)) {
            openAlarmSettings(context);
            return;
        }
        prefs.edit().putBoolean(AlarmReceiver.KEY_ENABLED, true).apply();
        long triggerAt = AlarmReceiver.arm(context);
        if (triggerAt <= 0L) {
            prefs.edit().putBoolean(AlarmReceiver.KEY_ENABLED, false)
                .putLong(AlarmReceiver.KEY_TRIGGER_AT, 0L).apply();
            updateWidgets(context);
            openAlarmSettings(context);
        }
    }

    public static void updateWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, AlarmWidgetProvider.class));
        for (int id : ids) render(context, manager, id);
    }

    private static void render(Context context, AppWidgetManager manager, int id) {
        SharedPreferences prefs = AlarmReceiver.prefs(context);
        boolean enabled = prefs.getBoolean(AlarmReceiver.KEY_ENABLED, false);
        long triggerAt = prefs.getLong(AlarmReceiver.KEY_TRIGGER_AT, 0L);
        String name = prefs.getString(AlarmReceiver.KEY_NAME, "");
        String title = prefs.getString(AlarmReceiver.KEY_LABEL_TITLE, "Radio alarm");
        String on = prefs.getString(AlarmReceiver.KEY_LABEL_ON, "On");
        String off = prefs.getString(AlarmReceiver.KEY_LABEL_OFF, "Off");

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_alarm_layout);
        views.setTextViewText(R.id.widget_alarm_title, title);
        views.setTextViewText(R.id.widget_alarm_time, enabled && triggerAt > 0L
            ? String.format(Locale.getDefault(), "%02d:%02d",
                prefs.getInt(AlarmReceiver.KEY_HOUR, 7), prefs.getInt(AlarmReceiver.KEY_MINUTE, 0))
            : "--:--");
        views.setTextViewText(R.id.widget_alarm_days, enabled ? daysLabel(prefs) : off);
        views.setTextViewText(R.id.widget_alarm_station,
            name == null || name.isEmpty() ? title : name);
        views.setTextViewText(R.id.widget_alarm_toggle, enabled ? on : off);
        views.setTextColor(R.id.widget_alarm_toggle, enabled
            ? Color.rgb(167, 139, 250) : Color.rgb(212, 212, 216));
        views.setContentDescription(R.id.widget_alarm_toggle, title + ": " + (enabled ? on : off));

        Intent toggle = new Intent(context, AlarmWidgetProvider.class).setAction(ACTION_TOGGLE);
        views.setOnClickPendingIntent(R.id.widget_alarm_toggle, PendingIntent.getBroadcast(
            context, 1201, toggle, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));

        Intent open = new Intent(context, AlarmWidgetProvider.class).setAction(ACTION_OPEN);
        PendingIntent openPi = PendingIntent.getBroadcast(context, 1202, open,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        views.setOnClickPendingIntent(R.id.widget_alarm_time, openPi);
        views.setOnClickPendingIntent(R.id.widget_alarm_days, openPi);
        views.setOnClickPendingIntent(R.id.widget_alarm_station, openPi);
        manager.updateAppWidget(id, views);
    }

    private static String daysLabel(SharedPreferences prefs) {
        String csv = prefs.getString(AlarmReceiver.KEY_DAYS, "");
        if (csv == null || csv.trim().isEmpty()) {
            return prefs.getString(AlarmReceiver.KEY_LABEL_ONCE, "One time");
        }
        Set<String> selected = new HashSet<>();
        for (String day : csv.split(",")) selected.add(day.trim());
        if (selected.size() == 7) return prefs.getString(AlarmReceiver.KEY_LABEL_EVERY_DAY, "Every day");
        String[] labels = prefs.getString(AlarmReceiver.KEY_LABEL_DAYS, "Mon,Tue,Wed,Thu,Fri,Sat,Sun").split(",", -1);
        int[] order = {1, 2, 3, 4, 5, 6, 0};
        StringBuilder result = new StringBuilder();
        for (int i = 0; i < order.length && i < labels.length; i++) {
            if (!selected.contains(String.valueOf(order[i]))) continue;
            if (result.length() > 0) result.append(" ");
            result.append(labels[i]);
        }
        return result.toString();
    }

    private static void openAlarmSettings(Context context) {
        Intent open = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (open == null) return;
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        open.putExtra(RadioWidgetProvider.EXTRA_WIDGET_ACTION, "open_alarm");
        context.startActivity(open);
    }
}
