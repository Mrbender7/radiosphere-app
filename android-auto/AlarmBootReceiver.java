package com.fhm.radiosphere;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;

/**
 * AlarmBootReceiver — Radio alarm (Premium).
 *
 * AlarmManager forgets every alarm when the phone restarts, and a wall-clock alarm must be
 * recomputed when the time or the time zone changes. This receiver only re-arms the saved
 * alarm; it never starts playback or a foreground service.
 */
public class AlarmBootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(action)
            || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)
            || Intent.ACTION_TIME_CHANGED.equals(action)
            || Intent.ACTION_TIMEZONE_CHANGED.equals(action)) {
            long at = AlarmReceiver.arm(context);
            Log.d("RadioAlarm", "Re-armed after " + action + " -> " + at);
        }
    }
}
