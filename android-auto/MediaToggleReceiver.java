package com.fhm.radiosphere;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;

/**
 * MediaToggleReceiver — Receives TOGGLE_PLAYBACK broadcast from the unified
 * MediaStyle notification (Pause/Play action) and forwards it to the JS layer
 * via RadioAutoPlugin so the WebView's <audio> element is the one that toggles.
 *
 * v1.3.5: Forward directly to RadioAutoPlugin (the previous setToggleListener
 * mechanism was never wired and silently dropped every tap).
 */
public class MediaToggleReceiver extends BroadcastReceiver {

    private static final String TAG = "MediaToggleReceiver";

    @Override
    public void onReceive(Context context, Intent intent) {
        Log.d(TAG, "TOGGLE_PLAYBACK broadcast received");
        RadioAutoPlugin plugin = RadioAutoPlugin.getActiveInstance();
        if (plugin != null) {
            plugin.notifyToggleFromNotification();
        } else {
            Log.w(TAG, "No active RadioAutoPlugin instance — toggle dropped");
        }
    }
}
