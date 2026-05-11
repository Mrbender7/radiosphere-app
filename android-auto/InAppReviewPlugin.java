package com.fhm.radiosphere;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import com.google.android.play.core.review.ReviewInfo;
import com.google.android.play.core.review.ReviewManager;
import com.google.android.play.core.review.ReviewManagerFactory;
import com.google.android.gms.tasks.Task;

/**
 * Capacitor plugin that wraps the Google Play In-App Review API.
 *
 * Setup required in android/app/build.gradle:
 *
 *   dependencies {
 *       implementation 'com.google.android.play:review:2.0.1'
 *   }
 *
 * Register it in MainActivity.java:
 *
 *   registerPlugin(InAppReviewPlugin.class);
 *
 * Notes:
 *  - Google throttles how often the in-app review dialog actually appears.
 *    The flow may resolve silently without showing anything; this is by design.
 *  - In-App Review only works for apps installed via Google Play (signed build,
 *    internal/closed/open testing track, or production).
 */
@CapacitorPlugin(name = "InAppReviewPlugin")
public class InAppReviewPlugin extends Plugin {

    @PluginMethod
    public void openStoreListing(final PluginCall call) {
        try {
            final String packageName = getContext().getPackageName();
            getActivity().runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + packageName));
                    intent.setPackage("com.android.vending");
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getActivity().startActivity(intent);

                    JSObject ret = new JSObject();
                    ret.put("opened", true);
                    ret.put("url", "market://details?id=" + packageName);
                    call.resolve(ret);
                } catch (ActivityNotFoundException marketMissing) {
                    try {
                        String webUrl = "https://play.google.com/store/apps/details?id=" + packageName;
                        Intent webIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(webUrl));
                        webIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        getActivity().startActivity(webIntent);

                        JSObject ret = new JSObject();
                        ret.put("opened", true);
                        ret.put("url", webUrl);
                        call.resolve(ret);
                    } catch (Exception webError) {
                        call.reject("Unable to open Play Store: " + webError.getMessage(), webError);
                    }
                } catch (Exception e) {
                    call.reject("Unable to open Play Store: " + e.getMessage(), e);
                }
            });
        } catch (Exception e) {
            call.reject("Unable to open Play Store: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void requestReview(final PluginCall call) {
        try {
            final ReviewManager manager = ReviewManagerFactory.create(getContext());
            Task<ReviewInfo> request = manager.requestReviewFlow();
            request.addOnCompleteListener(task -> {
                if (!task.isSuccessful()) {
                    JSObject ret = new JSObject();
                    ret.put("shown", false);
                    call.resolve(ret);
                    return;
                }
                ReviewInfo reviewInfo = task.getResult();
                Task<Void> flow = manager.launchReviewFlow(getActivity(), reviewInfo);
                flow.addOnCompleteListener(t -> {
                    JSObject ret = new JSObject();
                    // Google does not tell us whether the user actually rated.
                    ret.put("shown", true);
                    call.resolve(ret);
                });
            });
        } catch (Exception e) {
            call.reject("In-App Review failed: " + e.getMessage(), e);
        }
    }
}
