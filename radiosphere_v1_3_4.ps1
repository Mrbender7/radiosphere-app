# radiosphere_v1_3_3.ps1
# v1.3.3 -- Build complet: Android Auto + Widget + Cast + Billing + In-App Review (Google Play)
# Notes cumulees v1.3.3: ExoPlayer setHandleAudioBecomingNoisy + auto-reconnect / DefaultLoadControl assoupli.
# Notes cumulees v1.3.3: Ajout Hindi (hi), Russe (ru), Portugais bresilien (pt-BR) - 12 langues UI au total.
# =====================================================================
# GOOGLE PLAY VERSION — Incrementer $VersionCode a chaque envoi sur le Play Store
# =====================================================================
$VersionCode = 15
$VersionName = "1.3.3"
$RepoUrl = "https://github.com/Mrbender7/remix-of-radio-sphere"
$ProjectFolder = "radiosphere-1.3.3 (version 15)"
$UTF8NoBOM = New-Object System.Text.UTF8Encoding($False)

Write-Host ">>> Lancement du Build v1.3.3 - Android Auto + Cast + Billing + In-App Review" -ForegroundColor Cyan

if (Test-Path $ProjectFolder) { Remove-Item -Recurse -Force $ProjectFolder }
git clone $RepoUrl $ProjectFolder
cd $ProjectFolder
[System.Environment]::CurrentDirectory = (Get-Location).Path

# ===================================================================
# 1. Config Capacitor
# ===================================================================
Write-Host ">>> Configuration Capacitor..." -ForegroundColor Yellow
$ConfigJSON = @"
{
  "appId": "com.fhm.radiosphere",
  "appName": "RadioSphere.be",
  "webDir": "dist",
  "server": { "androidScheme": "https", "allowNavigation": ["*"] }
}
"@
[System.IO.File]::WriteAllText((Join-Path (Get-Location).Path "capacitor.config.json"), $ConfigJSON, $UTF8NoBOM)

# ===================================================================
# 2. Installation et Build
# ===================================================================
Write-Host ">>> Installation des dependances et build..." -ForegroundColor Yellow
npm install --legacy-peer-deps
npm install @capacitor/core @capacitor/cli @capawesome-team/capacitor-android-foreground-service @capacitor/app @capacitor/local-notifications @capacitor/filesystem @capacitor/share
npm run build
npm install @capacitor/android
npx cap add android

# ===================================================================
# 3. Generation des icones de notification
# ===================================================================
Write-Host ">>> Generation des icones de notification (fallback)..." -ForegroundColor Yellow

$sizes = @{ "mdpi"=24; "hdpi"=36; "xhdpi"=48; "xxhdpi"=72; "xxxhdpi"=96 }
foreach ($density in $sizes.Keys) {
    $dir = "android/app/src/main/res/drawable-$density"
    if (!(Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force }
    $src = "android/app/src/main/res/mipmap-$density/ic_launcher_foreground.png"
    if (!(Test-Path $src)) {
        $src = "android/app/src/main/res/mipmap-$density/ic_launcher.png"
    }
    if (Test-Path $src) {
        Copy-Item $src "$dir/ic_notification.png" -Force
        Write-Host "    Copie $density -> ic_notification.png" -ForegroundColor DarkGray
    } else {
        Write-Host "    ATTENTION: Pas de source pour $density" -ForegroundColor Red
    }
}

$DrawablePath = "android/app/src/main/res/drawable"
if (!(Test-Path $DrawablePath)) { New-Item -ItemType Directory -Path $DrawablePath -Force }
$FallbackSrc = "android/app/src/main/res/mipmap-mdpi/ic_launcher.png"
if (Test-Path $FallbackSrc) {
    Copy-Item $FallbackSrc "$DrawablePath/ic_notification.png" -Force
    Write-Host "    Fallback drawable/ic_notification.png OK" -ForegroundColor DarkGray
}

# Copy station_placeholder.jpg for default artwork
$PlaceholderSrc = "android-auto/res/drawable/station_placeholder.jpg"
if (Test-Path $PlaceholderSrc) {
    Copy-Item $PlaceholderSrc "$DrawablePath/station_placeholder.jpg" -Force
    Write-Host "    station_placeholder.jpg copie dans drawable/" -ForegroundColor Green
} else {
    Write-Host "    ATTENTION: station_placeholder.jpg introuvable dans android-auto/res/drawable/" -ForegroundColor Red
}

# ===================================================================
# 3b. Generation automotive_app_desc.xml
# ===================================================================
Write-Host ">>> Generation automotive_app_desc.xml..." -ForegroundColor Yellow
$XmlDir = "android/app/src/main/res/xml"
if (!(Test-Path $XmlDir)) { New-Item -ItemType Directory -Path $XmlDir -Force | Out-Null }

$AutoDescContent = @'
<?xml version="1.0" encoding="utf-8"?>
<automotiveApp>
    <uses name="media" />
</automotiveApp>
'@
[System.IO.File]::WriteAllText((Join-Path (Get-Location).Path "$XmlDir/automotive_app_desc.xml"), $AutoDescContent, $UTF8NoBOM)

# ===================================================================
# 3c. Generation network_security_config.xml
# ===================================================================
Write-Host ">>> Generation network_security_config.xml..." -ForegroundColor Yellow
$NetSecContent = @'
<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <base-config cleartextTrafficPermitted="true">
        <trust-anchors>
            <certificates src="system" />
        </trust-anchors>
    </base-config>
</network-security-config>
'@
[System.IO.File]::WriteAllText((Join-Path (Get-Location).Path "$XmlDir/network_security_config.xml"), $NetSecContent, $UTF8NoBOM)

# ===================================================================
# 3d. Generation du design et metadonnees du Widget (NOUVEAU)
# ===================================================================
Write-Host ">>> Generation du layout du Widget (5x1)..." -ForegroundColor Yellow
$LayoutDir = "android/app/src/main/res/layout"
if (!(Test-Path $LayoutDir)) { New-Item -ItemType Directory -Path $LayoutDir -Force | Out-Null }

$WidgetXml = @'
<?xml version="1.0" encoding="utf-8"?>
<RelativeLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="#1A1A2E">

    <ImageView
        android:id="@+id/widget_background"
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:src="@drawable/station_placeholder"
        android:scaleType="centerCrop"
        android:alpha="0.4" />

    <TextView
        android:id="@+id/widget_title"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_centerVertical="true"
        android:layout_alignParentLeft="true"
        android:layout_toLeftOf="@+id/widget_play_pause"
        android:layout_marginLeft="16dp"
        android:layout_marginRight="8dp"
        android:text="RadioSphere.be"
        android:textColor="#FFFFFF"
        android:textSize="18sp"
        android:textStyle="bold"
        android:ellipsize="end"
        android:maxLines="1" />

    <ImageButton
        android:id="@+id/widget_play_pause"
        android:layout_width="48dp"
        android:layout_height="48dp"
        android:layout_alignParentRight="true"
        android:layout_centerVertical="true"
        android:layout_marginRight="8dp"
        android:background="?android:attr/selectableItemBackgroundBorderless"
        android:src="@android:drawable/ic_media_play"
        android:tint="#FFFFFF" />
</RelativeLayout>
'@
[System.IO.File]::WriteAllText((Join-Path (Get-Location).Path "$LayoutDir/widget_layout.xml"), $WidgetXml, $UTF8NoBOM)

$WidgetInfo = @'
<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="310dp"
    android:minHeight="40dp"
    android:updatePeriodMillis="0"
    android:initialLayout="@layout/widget_layout"
    android:resizeMode="horizontal"
    android:widgetCategory="home_screen">
</appwidget-provider>
'@
[System.IO.File]::WriteAllText((Join-Path (Get-Location).Path "$XmlDir/widget_info.xml"), $WidgetInfo, $UTF8NoBOM)


# ===================================================================
# 4. MANIFEST -- Permissions + Services + Android Auto + Cast + Widget
# ===================================================================
$ManifestPath = "android/app/src/main/AndroidManifest.xml"
if (Test-Path $ManifestPath) {
    Write-Host ">>> Manifest: Injection complete..." -ForegroundColor Yellow
    $ManifestContent = Get-Content $ManifestPath -Raw
    
    # Permissions
    $PermsList = @(
        "android.permission.INTERNET",
        "android.permission.WAKE_LOCK",
        "android.permission.FOREGROUND_SERVICE",
        "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK",
        "android.permission.BLUETOOTH_CONNECT",
        "android.permission.POST_NOTIFICATIONS",
        "android.permission.ACCESS_NETWORK_STATE",
        "android.permission.ACCESS_WIFI_STATE",
        "android.permission.CHANGE_WIFI_MULTICAST_STATE",
        "android.permission.ACCESS_FINE_LOCATION",
        "android.permission.ACCESS_COARSE_LOCATION",
        "com.android.vending.BILLING"
    )
    $PermsToAdd = ""
    foreach ($perm in $PermsList) {
        if ($ManifestContent -notmatch [regex]::Escape($perm)) {
            $PermsToAdd += "    <uses-permission android:name=`"$perm`" />`n"
        }
    }

    if ($ManifestContent -notmatch 'NEARBY_WIFI_DEVICES') {
        $PermsToAdd += '    <uses-permission android:name="android.permission.NEARBY_WIFI_DEVICES" android:usesPermissionFlags="neverForLocation" />' + "`n"
    }
    if ($PermsToAdd.Length -gt 0) {
        $ManifestContent = $ManifestContent -replace '(<manifest[^>]*>)', "`$1`n$PermsToAdd"
    }
    
    if ($ManifestContent -notmatch 'usesCleartextTraffic') { $ManifestContent = $ManifestContent -replace '<application', '<application android:usesCleartextTraffic="true"' }
    if ($ManifestContent -notmatch 'android:appCategory') { $ManifestContent = $ManifestContent -replace '<application', '<application android:appCategory="audio"' }
    $ManifestContent = [regex]::Replace($ManifestContent, 'android:allowBackup="[^"]*"', 'android:allowBackup="false"')
    if ($ManifestContent -notmatch 'android:allowBackup=') { $ManifestContent = $ManifestContent -replace '<application', '<application android:allowBackup="false"' }
    $ManifestContent = [regex]::Replace($ManifestContent, 'android:fullBackupContent="[^"]*"', 'android:fullBackupContent="false"')
    if ($ManifestContent -notmatch 'android:fullBackupContent=') { $ManifestContent = $ManifestContent -replace '<application', '<application android:fullBackupContent="false"' }
    if ($ManifestContent -notmatch 'networkSecurityConfig') { $ManifestContent = $ManifestContent -replace '<application', '<application android:networkSecurityConfig="@xml/network_security_config"' }
    
    # Services + Cast OptionsProvider + Widget Receiver
    $ServiceDecl = @"
    <receiver android:name="io.capawesome.capacitorjs.plugins.foregroundservice.NotificationActionBroadcastReceiver" />
    <service android:name="io.capawesome.capacitorjs.plugins.foregroundservice.AndroidForegroundService" android:foregroundServiceType="mediaPlayback" />

    <meta-data android:name="com.google.android.gms.car.application" android:resource="@xml/automotive_app_desc" />
    <service android:name=".RadioBrowserService" android:exported="true" android:enabled="true" android:foregroundServiceType="mediaPlayback" android:label="@string/app_name" android:icon="@mipmap/ic_launcher">
        <intent-filter>
            <action android:name="android.media.browse.MediaBrowserService" />
        </intent-filter>
    </service>

    <meta-data android:name="com.google.android.gms.car.notification.SmallIcon" android:resource="@drawable/ic_notification" />
    <meta-data android:name="com.google.android.gms.cast.framework.OPTIONS_PROVIDER_CLASS_NAME" android:value="__ACTUAL_PACKAGE__.CastOptionsProvider" />

    <receiver android:name=".MediaToggleReceiver" android:exported="false">
        <intent-filter>
            <action android:name="com.fhm.radiosphere.TOGGLE_PLAYBACK" />
        </intent-filter>
    </receiver>

    <receiver android:name=".RadioWidgetProvider" android:exported="true">
        <intent-filter>
            <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
        </intent-filter>
        <meta-data android:name="android.appwidget.provider" android:resource="@xml/widget_info" />
    </receiver>
"@
    $ManifestContent = $ManifestContent -replace '(<application[^>]*>)', "`$1`n$ServiceDecl"
    [System.IO.File]::WriteAllText((Join-Path (Get-Location).Path $ManifestPath), $ManifestContent, $UTF8NoBOM)
}

# ===================================================================
# 5. Gradle -- ExoPlayer + Media Compat + Cast + MediaRouter + Billing
# ===================================================================
$GradleAppPath = "android/app/build.gradle"
if (Test-Path $GradleAppPath) {
    Write-Host ">>> Gradle: ExoPlayer + Media Compat + Cast + MediaRouter + Billing..." -ForegroundColor Yellow
    $GradleContent = Get-Content $GradleAppPath -Raw
    $DepsBlock = @"
dependencies {
    implementation 'com.google.android.exoplayer:exoplayer-core:2.19.1'
    implementation 'com.google.android.exoplayer:exoplayer-ui:2.19.1'
    implementation 'androidx.media:media:1.7.0'
    implementation 'com.google.android.gms:play-services-cast-framework:21.4.0'
    implementation 'androidx.mediarouter:mediarouter:1.7.0'
    implementation 'com.android.billingclient:billing:8.0.0'
    implementation 'com.google.android.play:review:2.0.1'
    
"@
    $GradleContent = $GradleContent -replace 'dependencies \{', $DepsBlock

    # --- VersionCode / VersionName pour Google Play ---
    Write-Host ">>> Gradle: versionCode=$VersionCode, versionName=$VersionName..." -ForegroundColor Yellow
    $GradleContent = $GradleContent -replace '(versionCode\s+)\d+', "`${1}$VersionCode"
    $GradleContent = $GradleContent -replace '(versionName\s+)"[^"]*"', "`${1}`"$VersionName`""

    # --- ProGuard / R8 : génère mapping.txt pour Google Play ---
    Write-Host ">>> Gradle: Activation R8 + ProGuard (mapping.txt pour desobscurcissement)..." -ForegroundColor Yellow
    $BuildTypesBlock = @"

    buildTypes {
        release {
            minifyEnabled true
            shrinkResources true
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }
    }
"@
    if ($GradleContent -notmatch 'buildTypes') {
        $GradleContent = $GradleContent -replace '(defaultConfig\s*\{[^}]*\})', "`$1`n$BuildTypesBlock"
    }

    # --- Créer proguard-rules.pro si absent ---
    $ProguardPath = "android/app/proguard-rules.pro"
    if (!(Test-Path $ProguardPath)) {
        $ProguardRules = @"
# RadioSphere ProGuard Rules
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# Keep Capacitor
-keep class com.getcapacitor.** { *; }
-keep class com.fhm.radiosphere.** { *; }

# Keep ExoPlayer
-keep class com.google.android.exoplayer2.** { *; }

# Keep Cast SDK
-keep class com.google.android.gms.cast.** { *; }

# Keep Billing
-keep class com.android.vending.billing.** { *; }
"@
        [System.IO.File]::WriteAllText((Join-Path (Get-Location).Path $ProguardPath), $ProguardRules, $UTF8NoBOM)
        Write-Host "    proguard-rules.pro cree" -ForegroundColor DarkGray
    }

    [System.IO.File]::WriteAllText((Join-Path (Get-Location).Path $GradleAppPath), $GradleContent, $UTF8NoBOM)
}

# ===================================================================
# 6. Generation des fichiers natifs (JAVA)
# ===================================================================
Write-Host ">>> Generation des fichiers natifs (Java)..." -ForegroundColor Yellow

$JavaSrcBase = "android/app/src/main/java"
$PackageDir = "$JavaSrcBase/com/fhm/radiosphere"
if (!(Test-Path $PackageDir)) {
    $MainActFile = Get-ChildItem -Path $JavaSrcBase -Filter "MainActivity.*" -Recurse | Select-Object -First 1
    if ($MainActFile) {
        $PackageDir = $MainActFile.DirectoryName
    } else {
        $PackageDir = "$JavaSrcBase/com/fhm/radiosphere"
        New-Item -ItemType Directory -Path $PackageDir -Force | Out-Null
    }
}

$ActualPackage = "com.fhm.radiosphere"
$MainActSearch = Get-ChildItem -Path $JavaSrcBase -Filter "MainActivity.*" -Recurse | Select-Object -First 1
if ($MainActSearch) {
    $MainContent = Get-Content $MainActSearch.FullName -Raw
    if ($MainContent -match 'package\s+([\w.]+)') { $ActualPackage = $Matches[1] }
}

if (Test-Path $ManifestPath) {
    $ManifestContent = Get-Content $ManifestPath -Raw
    $ManifestContent = $ManifestContent -replace '__ACTUAL_PACKAGE__', $ActualPackage
    [System.IO.File]::WriteAllText((Join-Path (Get-Location).Path $ManifestPath), $ManifestContent, $UTF8NoBOM)
}

# --- RadioWidgetProvider.java (NOUVEAU) ---
Write-Host "    Generation RadioWidgetProvider.java..." -ForegroundColor DarkGray
$RadioWidgetProviderJava = @'
package __PACKAGE__;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.widget.RemoteViews;

public class RadioWidgetProvider extends AppWidgetProvider {

    public static void updateWidget(Context context, String name, boolean isPlaying, Bitmap artwork) {
        AppWidgetManager appWidgetManager = AppWidgetManager.getInstance(context);
        int[] appWidgetIds = appWidgetManager.getAppWidgetIds(new ComponentName(context, RadioWidgetProvider.class));

        for (int appWidgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_layout);
            
            views.setTextViewText(R.id.widget_title, name != null ? name : "RadioSphere.be");
            views.setImageViewResource(R.id.widget_play_pause, 
                isPlaying ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play);

            if (artwork != null) {
                views.setImageViewBitmap(R.id.widget_background, artwork);
            } else {
                views.setImageViewResource(R.id.widget_background, R.drawable.station_placeholder);
            }

            // On branche le bouton play/pause sur le receiver existant !
            Intent intent = new Intent("com.fhm.radiosphere.TOGGLE_PLAYBACK");
            intent.setPackage(context.getPackageName());
            PendingIntent pendingIntent = PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            views.setOnClickPendingIntent(R.id.widget_play_pause, pendingIntent);

            appWidgetManager.updateAppWidget(appWidgetId, views);
        }
    }
}
'@
$RadioWidgetProviderJava = $RadioWidgetProviderJava -replace '__PACKAGE__', $ActualPackage
[System.IO.File]::WriteAllText((Join-Path $PackageDir "RadioWidgetProvider.java"), $RadioWidgetProviderJava, $UTF8NoBOM)


# --- RadioAutoPlugin.java ---
$RadioAutoPluginJava = @'
package __PACKAGE__;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "RadioAutoPlugin")
public class RadioAutoPlugin extends Plugin {

    private static RadioAutoPlugin activeInstance;
    private static final String PREFS_NAME = "RadioAutoPrefs";
    private static final String KEY_FAVORITES = "favorites_json";
    private static final String KEY_RECENTS = "recents_json";
    private static final String KEY_PLAYBACK_STATE = "playback_state_json";

    public static RadioAutoPlugin getActiveInstance() { return activeInstance; }

    @Override
    public void load() { activeInstance = this; }

    private SharedPreferences getPrefs() { return getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE); }

    @PluginMethod
    public void syncFavorites(PluginCall call) {
        String stations = call.getString("stations", "[]");
        getPrefs().edit().putString(KEY_FAVORITES, stations).apply();
        RadioBrowserService.updateFavorites(stations);
        call.resolve();
    }

    @PluginMethod
    public void syncRecents(PluginCall call) {
        String stations = call.getString("stations", "[]");
        getPrefs().edit().putString(KEY_RECENTS, stations).apply();
        RadioBrowserService.updateRecents(stations);
        call.resolve();
    }

    @PluginMethod
    public void clearAppData(PluginCall call) {
        try {
            getPrefs().edit().remove(KEY_FAVORITES).remove(KEY_RECENTS).remove(KEY_PLAYBACK_STATE).apply();
            Context ctx = getContext();
            try { ctx.stopService(new Intent(ctx, RadioBrowserService.class)); } catch (Exception e) {}
            call.resolve();
        } catch (Exception e) { call.reject("Failed to clear app data", e); }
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

        String json = "{" + "\"stationId\":\"" + stationId + "\",\"name\":\"" + name.replace("\"", "\\\"") + "\",\"logo\":\"" + logo + "\",\"streamUrl\":\"" + streamUrl + "\",\"isPlaying\":" + isPlaying + ",\"tags\":\"" + tags.replace("\"", "\\\"") + "\",\"country\":\"" + country.replace("\"", "\\\"") + "\"}";
        getPrefs().edit().putString(KEY_PLAYBACK_STATE, json).apply();

        Context ctx = getContext();
        Intent serviceIntent = new Intent(ctx, RadioBrowserService.class);
        serviceIntent.setAction(RadioBrowserService.ACTION_UPDATE);
        serviceIntent.putExtra("station_name", name);
        serviceIntent.putExtra("station_logo", logo);
        serviceIntent.putExtra("is_playing", isPlaying);

        if (isPlaying) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) { ctx.startForegroundService(serviceIntent); } else { ctx.startService(serviceIntent); }
        } else {
            try { ctx.startService(serviceIntent); } catch (Exception e) {}
        }
        call.resolve();
    }

    public void notifyToggleFromNotification() { notifyListeners("mediaToggle", new com.getcapacitor.JSObject()); }

    /**
     * v2.5.3: Called by RadioBrowserService to emit events to JS from outside the plugin.
     * Needed because notifyListeners is protected.
     */
    public void notifyListenersExternal(String eventName, com.getcapacitor.JSObject data) {
        notifyListeners(eventName, data);
    }

    @PluginMethod
    public void stopService(PluginCall call) {
        Context ctx = getContext();
        Intent serviceIntent = new Intent(ctx, RadioBrowserService.class);
        serviceIntent.setAction(RadioBrowserService.ACTION_STOP);
        try { ctx.startService(serviceIntent); } catch (Exception e) {}
        call.resolve();
    }
}
'@
$RadioAutoPluginJava = $RadioAutoPluginJava -replace '__PACKAGE__', $ActualPackage
[System.IO.File]::WriteAllText((Join-Path $PackageDir "RadioAutoPlugin.java"), $RadioAutoPluginJava, $UTF8NoBOM)

# --- MediaToggleReceiver.java ---
$MediaToggleReceiverJava = @'
package __PACKAGE__;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;

public class MediaToggleReceiver extends BroadcastReceiver {
    private static final String TAG = "MediaToggleReceiver";
    @Override
    public void onReceive(Context context, Intent intent) {
        Log.d(TAG, "TOGGLE_PLAYBACK broadcast received");
        RadioAutoPlugin plugin = RadioAutoPlugin.getActiveInstance();
        if (plugin != null) { plugin.notifyToggleFromNotification(); }
    }
}
'@
$MediaToggleReceiverJava = $MediaToggleReceiverJava -replace '__PACKAGE__', $ActualPackage
[System.IO.File]::WriteAllText((Join-Path $PackageDir "MediaToggleReceiver.java"), $MediaToggleReceiverJava, $UTF8NoBOM)

# --- CastPlugin.java (Mise à jour v2.4.8 avec callback de status de lecture) ---
$CastPluginJava = @'
package __PACKAGE__;
import android.Manifest; import android.content.Context; import android.content.pm.PackageManager; import android.os.Build; import android.util.Log; import androidx.annotation.NonNull; import androidx.core.content.ContextCompat; import androidx.mediarouter.media.MediaRouteSelector; import androidx.mediarouter.media.MediaRouter; import com.getcapacitor.JSObject; import com.getcapacitor.Plugin; import com.getcapacitor.PluginCall; import com.getcapacitor.PluginMethod; import com.getcapacitor.annotation.CapacitorPlugin; import com.getcapacitor.annotation.Permission; import com.getcapacitor.annotation.PermissionCallback; import com.google.android.gms.cast.CastMediaControlIntent; import com.google.android.gms.cast.MediaInfo; import com.google.android.gms.cast.MediaLoadRequestData; import com.google.android.gms.cast.MediaMetadata; import com.google.android.gms.cast.framework.CastContext; import com.google.android.gms.cast.framework.CastSession; import com.google.android.gms.cast.framework.SessionManager; import com.google.android.gms.cast.framework.SessionManagerListener; import com.google.android.gms.cast.framework.media.RemoteMediaClient; import com.google.android.gms.common.images.WebImage; import android.net.Uri;

@CapacitorPlugin(name = "CastPlugin", permissions = { @Permission(alias = "network", strings = { "android.permission.ACCESS_FINE_LOCATION", "android.permission.ACCESS_COARSE_LOCATION", "android.permission.NEARBY_WIFI_DEVICES" }) })
public class CastPlugin extends Plugin {
    private static final String TAG = "CastPlugin";
    private static final String CAST_APP_ID = "65257ADB";
    private CastContext castContext; private MediaRouter mediaRouter; private MediaRouteSelector mediaRouteSelector;
    private boolean devicesAvailable = false; private PluginCall savedInitCall = null;
    private final SessionManagerListener<CastSession> sessionListener = new SessionManagerListener<CastSession>() {
        @Override public void onSessionStarting(@NonNull CastSession s) {}
        @Override public void onSessionStarted(@NonNull CastSession session, @NonNull String id) { 
            JSObject data = new JSObject(); data.put("connected", true); data.put("deviceName", session.getCastDevice() != null ? session.getCastDevice().getFriendlyName() : "Chromecast"); notifyListeners("castStateChanged", data); 
            JSObject p = new JSObject(); p.put("action", "pauseLocal"); notifyListeners("localAudioControl", p); 
            
            RemoteMediaClient rmc = session.getRemoteMediaClient();
            if (rmc != null) {
                rmc.registerCallback(new RemoteMediaClient.Callback() {
                    @Override
                    public void onStatusUpdated() {
                        JSObject d = new JSObject();
                        d.put("isPlaying", rmc.isPlaying());
                        notifyListeners("castMediaStatus", d);
                    }
                });
            }
        }
        @Override public void onSessionStartFailed(@NonNull CastSession s, int e) { JSObject d = new JSObject(); d.put("connected", false); notifyListeners("castStateChanged", d); }
        @Override public void onSessionEnding(@NonNull CastSession s) {}
        @Override public void onSessionEnded(@NonNull CastSession s, int e) { JSObject d = new JSObject(); d.put("connected", false); notifyListeners("castStateChanged", d); JSObject r = new JSObject(); r.put("action", "resumeLocal"); notifyListeners("localAudioControl", r); }
        @Override public void onSessionResuming(@NonNull CastSession s, @NonNull String id) {}
        @Override public void onSessionResumed(@NonNull CastSession session, boolean w) { 
            JSObject d = new JSObject(); d.put("connected", true); notifyListeners("castStateChanged", d);
            RemoteMediaClient rmc = session.getRemoteMediaClient();
            if (rmc != null) {
                rmc.registerCallback(new RemoteMediaClient.Callback() {
                    @Override
                    public void onStatusUpdated() {
                        JSObject status = new JSObject();
                        status.put("isPlaying", rmc.isPlaying());
                        notifyListeners("castMediaStatus", status);
                    }
                });
            }
        }
        @Override public void onSessionResumeFailed(@NonNull CastSession s, int e) {} @Override public void onSessionSuspended(@NonNull CastSession s, int r) {}
    };
    private final MediaRouter.Callback mediaRouterCallback = new MediaRouter.Callback() {
        @Override public void onRouteAdded(@NonNull MediaRouter r, @NonNull MediaRouter.RouteInfo o) { updateDeviceAvailability(r); }
        @Override public void onRouteRemoved(@NonNull MediaRouter r, @NonNull MediaRouter.RouteInfo o) { updateDeviceAvailability(r); }
        @Override public void onRouteChanged(@NonNull MediaRouter r, @NonNull MediaRouter.RouteInfo o) { updateDeviceAvailability(r); }
    };
    private void updateDeviceAvailability(MediaRouter router) { boolean has = false; for (MediaRouter.RouteInfo r : router.getRoutes()) { if (r.matchesSelector(mediaRouteSelector) && !r.isDefault()) { has = true; break; } } if (has != devicesAvailable) { devicesAvailable = has; JSObject d = new JSObject(); d.put("available", has); notifyListeners("castDevicesAvailable", d); } }
    private boolean hasPerms() { Context c = getContext(); if (Build.VERSION.SDK_INT >= 33) { return ContextCompat.checkSelfPermission(c, "android.permission.NEARBY_WIFI_DEVICES") == PackageManager.PERMISSION_GRANTED && ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED; } return ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED || ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED; }
    @PluginMethod public void checkDiscoveryPermissions(PluginCall call) { JSObject r = new JSObject(); r.put("granted", hasPerms()); call.resolve(r); }
    @PluginMethod public void requestDiscoveryPermissions(PluginCall call) { if (hasPerms()) { JSObject r = new JSObject(); r.put("granted", true); call.resolve(r); return; } requestPermissionForAlias("network", call, "networkPermissionCallback"); }
    @PermissionCallback private void networkPermissionCallback(PluginCall call) { boolean g = hasPerms(); JSObject r = new JSObject(); r.put("granted", g); call.resolve(r); if (g && savedInitCall != null) { PluginCall s = savedInitCall; savedInitCall = null; doInitialize(s); } }
    @PluginMethod public void initialize(PluginCall call) { if (!hasPerms()) { savedInitCall = call; requestPermissionForAlias("network", call, "networkPermissionCallback"); return; } doInitialize(call); }
    private void doInitialize(PluginCall call) { try { getActivity().runOnUiThread(() -> { try { castContext = CastContext.getSharedInstance(getContext()); castContext.getSessionManager().addSessionManagerListener(sessionListener, CastSession.class); mediaRouteSelector = new MediaRouteSelector.Builder().addControlCategory(CastMediaControlIntent.categoryForCast(CAST_APP_ID)).build(); mediaRouter = MediaRouter.getInstance(getContext()); mediaRouter.addCallback(mediaRouteSelector, mediaRouterCallback, MediaRouter.CALLBACK_FLAG_REQUEST_DISCOVERY | MediaRouter.CALLBACK_FLAG_PERFORM_ACTIVE_SCAN); updateDeviceAvailability(mediaRouter); JSObject res = new JSObject(); res.put("initialized", true); res.put("available", devicesAvailable); call.resolve(res); } catch (Exception e) { call.reject(e.getMessage()); } }); } catch (Exception e) { call.reject(e.getMessage()); } }
    @PluginMethod public void requestSession(PluginCall call) { if (!hasPerms()) { requestPermissionForAlias("network", call, "networkPermissionCallback"); return; } try { getActivity().runOnUiThread(() -> { try { if (mediaRouter != null) { androidx.mediarouter.app.MediaRouteChooserDialog d = new androidx.mediarouter.app.MediaRouteChooserDialog(getActivity()); d.setRouteSelector(mediaRouteSelector); d.show(); call.resolve(); } else { call.reject("Not init"); } } catch (Exception e) { call.reject(e.getMessage()); } }); } catch (Exception e) { call.reject(e.getMessage()); } }
    @PluginMethod public void endSession(PluginCall call) { try { getActivity().runOnUiThread(() -> { try { if (castContext != null) { CastSession s = castContext.getSessionManager().getCurrentCastSession(); if (s != null) castContext.getSessionManager().endCurrentSession(true); } call.resolve(); } catch (Exception e) { call.reject(e.getMessage()); } }); } catch (Exception e) { call.reject(e.getMessage()); } }
    @PluginMethod public void loadMedia(PluginCall call) { String u = call.getString("streamUrl", ""); String t = call.getString("title", "RadioSphere.be"); String l = call.getString("logo", ""); try { getActivity().runOnUiThread(() -> { try { CastSession s = castContext != null ? castContext.getSessionManager().getCurrentCastSession() : null; if (s == null) { call.reject("No session"); return; } RemoteMediaClient r = s.getRemoteMediaClient(); if (r == null) { call.reject("No client"); return; } MediaMetadata m = new MediaMetadata(MediaMetadata.MEDIA_TYPE_MUSIC_TRACK); m.putString(MediaMetadata.KEY_TITLE, t); m.putString(MediaMetadata.KEY_ARTIST, "RadioSphere.be"); if (!l.isEmpty()) m.addImage(new WebImage(Uri.parse(l.replace("http://", "https://")))); MediaInfo info = new MediaInfo.Builder(u).setStreamType(MediaInfo.STREAM_TYPE_LIVE).setContentType("audio/*").setMetadata(m).build(); r.load(new MediaLoadRequestData.Builder().setMediaInfo(info).setAutoplay(true).build()); call.resolve(); } catch (Exception e) { call.reject(e.getMessage()); } }); } catch (Exception e) { call.reject(e.getMessage()); } }
    @PluginMethod public void togglePlayPause(PluginCall call) { try { getActivity().runOnUiThread(() -> { try { CastSession s = castContext != null ? castContext.getSessionManager().getCurrentCastSession() : null; if (s != null && s.getRemoteMediaClient() != null) { RemoteMediaClient c = s.getRemoteMediaClient(); if (c.isPlaying()) c.pause(); else c.play(); } call.resolve(); } catch (Exception e) { call.reject(e.getMessage()); } }); } catch (Exception e) { call.reject(e.getMessage()); } }
    @Override protected void handleOnDestroy() { if (castContext != null) castContext.getSessionManager().removeSessionManagerListener(sessionListener, CastSession.class); if (mediaRouter != null) mediaRouter.removeCallback(mediaRouterCallback); super.handleOnDestroy(); }
}
'@
$CastPluginJava = $CastPluginJava -replace '__PACKAGE__', $ActualPackage
[System.IO.File]::WriteAllText((Join-Path $PackageDir "CastPlugin.java"), $CastPluginJava, $UTF8NoBOM)

# --- CastOptionsProvider.java ---
$CastOptionsProviderJava = @'
package __PACKAGE__;
import android.content.Context; import com.google.android.gms.cast.CastMediaControlIntent; import com.google.android.gms.cast.framework.CastOptions; import com.google.android.gms.cast.framework.OptionsProvider; import com.google.android.gms.cast.framework.SessionProvider; import java.util.List;
public class CastOptionsProvider implements OptionsProvider {
    @Override public CastOptions getCastOptions(Context context) { return new CastOptions.Builder().setReceiverApplicationId("65257ADB").build(); }
    @Override public List<SessionProvider> getAdditionalSessionProviders(Context context) { return null; }
}
'@
$CastOptionsProviderJava = $CastOptionsProviderJava -replace '__PACKAGE__', $ActualPackage
[System.IO.File]::WriteAllText((Join-Path $PackageDir "CastOptionsProvider.java"), $CastOptionsProviderJava, $UTF8NoBOM)

# --- BillingPlugin.java ---
$BillingPluginJava = @'
package __PACKAGE__;

import android.app.Activity;
import android.util.Log;
import androidx.annotation.NonNull;
import com.android.billingclient.api.*;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.List;

@CapacitorPlugin(name = "BillingPlugin")
public class BillingPlugin extends Plugin implements PurchasesUpdatedListener {

    private static final String PRODUCT_ID = "rs_premium_lifetime";
    private BillingClient billingClient;
    private PluginCall pendingPurchaseCall;

    @Override
    public void load() {
        billingClient = BillingClient.newBuilder(getContext())
            .setListener(this)
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .build();
    }

    private void ensureConnected(Runnable onConnected, PluginCall call) {
        if (billingClient.isReady()) {
            onConnected.run();
            return;
        }
        billingClient.startConnection(new BillingClientStateListener() {
            @Override
            public void onBillingSetupFinished(@NonNull BillingResult result) {
                if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) { onConnected.run(); } else { call.reject("Billing setup failed"); }
            }
            @Override
            public void onBillingServiceDisconnected() {}
        });
    }

    @PluginMethod
    public void queryPurchases(PluginCall call) {
        ensureConnected(() -> {
            billingClient.queryPurchasesAsync(
                QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build(),
                (billingResult, purchases) -> {
                    boolean isPremium = false;
                    if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK && purchases != null) {
                        for (Purchase purchase : purchases) {
                            if (purchase.getProducts().contains(PRODUCT_ID) && purchase.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                                isPremium = true;
                                acknowledgePurchaseIfNeeded(purchase);
                                break;
                            }
                        }
                    }
                    JSObject result = new JSObject(); result.put("isPremium", isPremium); call.resolve(result);
                }
            );
        }, call);
    }

    @PluginMethod
    public void purchasePremium(PluginCall call) {
        ensureConnected(() -> {
            List<QueryProductDetailsParams.Product> productList = new ArrayList<>();
            productList.add(QueryProductDetailsParams.Product.newBuilder().setProductId(PRODUCT_ID).setProductType(BillingClient.ProductType.INAPP).build());

            QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder().setProductList(productList).build();

            billingClient.queryProductDetailsAsync(params, (billingResult, queryProductDetailsResult) -> {
                List<ProductDetails> productDetailsList = queryProductDetailsResult.getProductDetailsList();
                if (billingResult.getResponseCode() != BillingClient.BillingResponseCode.OK || productDetailsList == null || productDetailsList.isEmpty()) {
                    call.reject("Product not found"); return;
                }
                ProductDetails productDetails = productDetailsList.get(0);
                pendingPurchaseCall = call;

                List<BillingFlowParams.ProductDetailsParams> pdpList = new ArrayList<>();
                pdpList.add(BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(productDetails).build());

                BillingFlowParams flowParams = BillingFlowParams.newBuilder().setProductDetailsParamsList(pdpList).build();

                Activity activity = getActivity();
                if (activity != null) {
                    activity.runOnUiThread(() -> {
                        BillingResult launchResult = billingClient.launchBillingFlow(activity, flowParams);
                        if (launchResult.getResponseCode() != BillingClient.BillingResponseCode.OK) { pendingPurchaseCall = null; call.reject("Launch failed"); }
                    });
                } else { pendingPurchaseCall = null; call.reject("No activity"); }
            });
        }, call);
    }

    @PluginMethod
    public void restorePurchases(PluginCall call) { queryPurchases(call); }

    @Override
    public void onPurchasesUpdated(@NonNull BillingResult billingResult, List<Purchase> purchases) {
        if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK && purchases != null) {
            for (Purchase purchase : purchases) {
                if (purchase.getProducts().contains(PRODUCT_ID) && purchase.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                    acknowledgePurchaseIfNeeded(purchase);
                    if (pendingPurchaseCall != null) { JSObject result = new JSObject(); result.put("purchased", true); pendingPurchaseCall.resolve(result); pendingPurchaseCall = null; }
                    return;
                }
            }
            // Purchase OK but product not in list
            Log.w("BillingPlugin", "onPurchasesUpdated: OK but product " + PRODUCT_ID + " not found in purchase list");
            if (pendingPurchaseCall != null) { pendingPurchaseCall.reject("Product not found in purchase list"); pendingPurchaseCall = null; }
            return;
        }
        if (pendingPurchaseCall != null) {
            if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.USER_CANCELED) { JSObject result = new JSObject(); result.put("purchased", false); pendingPurchaseCall.resolve(result); } 
            else { Log.e("BillingPlugin", "onPurchasesUpdated failed, code=" + billingResult.getResponseCode()); pendingPurchaseCall.reject("Purchase failed: code=" + billingResult.getResponseCode()); }
            pendingPurchaseCall = null;
        }
    }

    private void acknowledgePurchaseIfNeeded(Purchase purchase) {
        if (!purchase.isAcknowledged()) {
            AcknowledgePurchaseParams params = AcknowledgePurchaseParams.newBuilder().setPurchaseToken(purchase.getPurchaseToken()).build();
            billingClient.acknowledgePurchase(params, billingResult -> {
                if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                    Log.i("BillingPlugin", "Purchase acknowledged successfully for token: " + purchase.getPurchaseToken());
                } else {
                    Log.e("BillingPlugin", "Acknowledge failed, code=" + billingResult.getResponseCode());
                }
            });
        }
    }

    @Override
    protected void handleOnDestroy() { if (billingClient != null) { billingClient.endConnection(); } super.handleOnDestroy(); }
}
'@
$BillingPluginJava = $BillingPluginJava -replace '__PACKAGE__', $ActualPackage
[System.IO.File]::WriteAllText((Join-Path $PackageDir "BillingPlugin.java"), $BillingPluginJava, $UTF8NoBOM)

# --- RadioBrowserService.java ---
$RadioBrowserServiceJava = @'
package __PACKAGE__;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.AudioManager;
import android.media.AudioFocusRequest;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.support.v4.media.MediaBrowserCompat;
import android.support.v4.media.MediaDescriptionCompat;
import android.support.v4.media.MediaMetadataCompat;
import android.support.v4.media.session.MediaSessionCompat;
import android.support.v4.media.session.PlaybackStateCompat;
import android.util.Log;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.media.MediaBrowserServiceCompat;
import androidx.media.app.NotificationCompat.MediaStyle;
import com.google.android.exoplayer2.C;
import com.google.android.exoplayer2.DefaultLoadControl;
import com.google.android.exoplayer2.ExoPlayer;
import com.google.android.exoplayer2.LoadControl;
import com.google.android.exoplayer2.MediaItem;
import com.google.android.exoplayer2.PlaybackException;
import com.google.android.exoplayer2.Player;
import com.google.android.exoplayer2.audio.AudioAttributes;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicInteger;

public class RadioBrowserService extends MediaBrowserServiceCompat {

    private static final String TAG = "RadioBrowserService";
    private static final String ROOT_ID = "root";
    private static final String FAVORITES_ID = "favorites";
    private static final String RECENTS_ID = "recents";
    private static final String TOP_STATIONS_ID = "top_stations";
    private static final String STATION_PREFIX = "station:";
    private static final String PREFS_NAME = "RadioAutoPrefs";
    private static final String KEY_FAVORITES = "favorites_json";
    private static final String KEY_RECENTS = "recents_json";
    private static final String USER_AGENT = "RadioSphere/1.3";
    private static final int STREAM_BUFFER_TIMEOUT_MS = 8000;
    private static final int RESOLVE_TIMEOUT_MS = 8000;
    private static final int NETWORK_TIMEOUT_MS = 5000;

    private static final String AUTO_CHANNEL_ID = "radio_auto_playback";
    private static final int AUTO_NOTIFICATION_ID = 3001;
    private boolean foregroundStarted = false;

    public static final String ACTION_UPDATE = "com.fhm.radiosphere.ACTION_UPDATE_MEDIA";
    public static final String ACTION_STOP = "com.fhm.radiosphere.ACTION_STOP_MEDIA";
    public static final String BROADCAST_TOGGLE = "com.fhm.radiosphere.TOGGLE_PLAYBACK";

    private Bitmap cachedMirrorArtwork;
    private String cachedMirrorLogoUrl = "";

    private static RadioBrowserService activeInstance;

    private static final String[] API_MIRRORS = {
        "https://de1.api.radio-browser.info",
        "https://fr1.api.radio-browser.info",
        "https://at1.api.radio-browser.info",
        "https://nl1.api.radio-browser.info"
    };

    private MediaSessionCompat mediaSession;
    private ExoPlayer player;
    private AudioManager audioManager;
    private AudioFocusRequest audioFocusRequest;
    private List<StationData> currentStations = new ArrayList<>();
    private int currentIndex = -1;
    private Handler handler = new Handler(Looper.getMainLooper());
    private Runnable bufferingTimeoutRunnable;
    private StationData currentStation;
    private boolean triedProtocolFallback = false;
    private final ExecutorService streamResolverExecutor = Executors.newSingleThreadExecutor();
    private final AtomicInteger playbackRequestSeq = new AtomicInteger(0);

    private BroadcastReceiver noisyReceiver;
    private boolean noisyReceiverRegistered = false;

    // v2.5.4: Auto-reconnect on transient stream errors (4G handover, pre-roll ad cuts).
    private static final int MAX_RECONNECT_ATTEMPTS = 3;
    private static final long[] RECONNECT_BACKOFF_MS = { 1000L, 3000L, 6000L };
    private int reconnectAttempts = 0;
    private Runnable reconnectRunnable;

    private static class StationData {
        final String id, name, streamUrl, logo, country, tags;
        StationData(String id, String name, String streamUrl, String logo, String country, String tags) {
            this.id = id; this.name = name; this.streamUrl = streamUrl;
            this.logo = logo; this.country = country; this.tags = tags;
        }
    }

    public static void updateFavorites(String json) { if (activeInstance != null) activeInstance.notifyChildrenChanged(FAVORITES_ID); }
    public static void updateRecents(String json) { if (activeInstance != null) activeInstance.notifyChildrenChanged(RECENTS_ID); }

    private final AudioManager.OnAudioFocusChangeListener audioFocusChangeListener = focusChange -> {
        switch (focusChange) {
            case AudioManager.AUDIOFOCUS_LOSS:
            case AudioManager.AUDIOFOCUS_LOSS_TRANSIENT:
                player.pause();
                updatePlaybackState(PlaybackStateCompat.STATE_PAUSED);
                break;
            case AudioManager.AUDIOFOCUS_GAIN:
                player.setVolume(1.0f);
                break;
            case AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK:
                player.setVolume(0.2f);
                break;
        }
    };

    private boolean requestAudioFocus() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            audioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                .setOnAudioFocusChangeListener(audioFocusChangeListener)
                .setWillPauseWhenDucked(true).build();
            return audioManager.requestAudioFocus(audioFocusRequest) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
        } else {
            return audioManager.requestAudioFocus(audioFocusChangeListener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
        }
    }

    private void abandonAudioFocus() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && audioFocusRequest != null) { audioManager.abandonAudioFocusRequest(audioFocusRequest); } 
        else { audioManager.abandonAudioFocus(audioFocusChangeListener); }
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(AUTO_CHANNEL_ID, "RadioSphere.be Playback", NotificationManager.IMPORTANCE_LOW);
            channel.setShowBadge(false); channel.setDescription("Notification pour la lecture RadioSphere.be"); channel.enableVibration(false);
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.createNotificationChannel(channel);
        }
    }

    private void startAsForeground(String stationName, boolean isPlaying) {
        Notification notification = buildUnifiedNotification(stationName, isPlaying, null);
        if (!foregroundStarted) {
            if (Build.VERSION.SDK_INT >= 34) { startForeground(AUTO_NOTIFICATION_ID, notification, android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK); } 
            else { startForeground(AUTO_NOTIFICATION_ID, notification); }
            foregroundStarted = true;
        } else {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(AUTO_NOTIFICATION_ID, notification);
        }
    }

    private Notification buildUnifiedNotification(String stationName, boolean isPlaying, Bitmap artwork) {
        Intent openIntent = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent contentIntent = PendingIntent.getActivity(this, 0, openIntent != null ? openIntent : new Intent(), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Intent toggleIntent = new Intent(BROADCAST_TOGGLE);
        toggleIntent.setPackage(getPackageName());
        PendingIntent togglePendingIntent = PendingIntent.getBroadcast(this, 0, toggleIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        int toggleIcon = isPlaying ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play;
        String toggleLabel = isPlaying ? "Pause" : "Play";
        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, AUTO_CHANNEL_ID)
            .setContentTitle(stationName != null ? stationName : "RadioSphere.be")
            .setContentText("RadioSphere.be").setSubText("Live")
            .setSmallIcon(getApplicationInfo().icon).setContentIntent(contentIntent)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC).setOngoing(isPlaying).setShowWhen(false)
            .addAction(toggleIcon, toggleLabel, togglePendingIntent)
            .setStyle(new MediaStyle().setMediaSession(mediaSession.getSessionToken()).setShowActionsInCompactView(0));
        if (artwork != null) {
            builder.setLargeIcon(artwork);
        } else {
            Bitmap fallback = BitmapFactory.decodeResource(getResources(), R.drawable.station_placeholder);
            if (fallback != null) builder.setLargeIcon(fallback);
        }
        return builder.build();
    }

    @Override
    public void onCreate() {
        super.onCreate();
        activeInstance = this;
        audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        createNotificationChannel();
        // v2.5.4: setHandleAudioBecomingNoisy + AudioFocus + relaxed LoadControl
        AudioAttributes audioAttrs = new AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MUSIC).build();
        LoadControl loadControl = new DefaultLoadControl.Builder().setBufferDurationsMs(15000, 50000, 2500, 5000).build();
        player = new ExoPlayer.Builder(this).setLoadControl(loadControl).setAudioAttributes(audioAttrs, true).setHandleAudioBecomingNoisy(true).build();
        player.addListener(playerListener);
        mediaSession = new MediaSessionCompat(this, "RadioSphereSession");
        mediaSession.setFlags(MediaSessionCompat.FLAG_HANDLES_MEDIA_BUTTONS | MediaSessionCompat.FLAG_HANDLES_TRANSPORT_CONTROLS);
        mediaSession.setCallback(mediaSessionCallback);
        mediaSession.setActive(true);
        setSessionToken(mediaSession.getSessionToken());
        updatePlaybackState(PlaybackStateCompat.STATE_NONE);

        // v2.5.3: Register AUDIO_BECOMING_NOISY receiver (vehicle/BT disconnect -> silence)
        noisyReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (AudioManager.ACTION_AUDIO_BECOMING_NOISY.equals(intent.getAction())) {
                    Log.d(TAG, "AUDIO_BECOMING_NOISY: vehicle/BT disconnected, pausing ExoPlayer");
                    player.pause();
                    updatePlaybackState(PlaybackStateCompat.STATE_PAUSED);
                    if (currentStation != null) updateMirrorNotification(currentStation.name, false, cachedMirrorArtwork);
                    notifyJsVehicleDisconnected();
                }
            }
        };
        IntentFilter noisyFilter = new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY);
        registerReceiver(noisyReceiver, noisyFilter);
        noisyReceiverRegistered = true;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) return START_NOT_STICKY;
        String action = intent.getAction();
        if (ACTION_STOP.equals(action)) {
            if (foregroundStarted) { stopForeground(true); foregroundStarted = false; }
            forceResetPlayerForSwitch();
            stopSelf();
            return START_NOT_STICKY;
        }
        if (ACTION_UPDATE.equals(action)) {
            String name = intent.getStringExtra("station_name");
            String logo = intent.getStringExtra("station_logo");
            boolean isPlaying = intent.getBooleanExtra("is_playing", false);
            if (name == null) name = "RadioSphere.be";
            if (logo == null) logo = "";
            final String finalLogo = logo;
            final String finalName = name;
            final boolean finalIsPlaying = isPlaying;
            if (!logo.isEmpty() && !logo.equals(cachedMirrorLogoUrl)) {
                cachedMirrorLogoUrl = logo;
                new Thread(() -> {
                    cachedMirrorArtwork = downloadBitmap(finalLogo);
                    updateMirrorNotification(finalName, finalIsPlaying, cachedMirrorArtwork);
                }).start();
            } else if (logo.isEmpty()) { cachedMirrorLogoUrl = ""; cachedMirrorArtwork = null; }
            updateMirrorNotification(name, isPlaying, cachedMirrorArtwork);
        }
        return START_NOT_STICKY;
    }

    private void updateMirrorNotification(String name, boolean isPlaying, Bitmap artwork) {
        MediaMetadataCompat.Builder metaBuilder = new MediaMetadataCompat.Builder()
            .putString(MediaMetadataCompat.METADATA_KEY_TITLE, name)
            .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, "RadioSphere.be")
            .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, "Live")
            .putLong(MediaMetadataCompat.METADATA_KEY_DURATION, -1);
        if (artwork != null) {
            metaBuilder.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, artwork);
            metaBuilder.putBitmap(MediaMetadataCompat.METADATA_KEY_ART, artwork);
        } else {
            Bitmap fallback = BitmapFactory.decodeResource(getResources(), R.drawable.station_placeholder);
            if (fallback != null) {
                metaBuilder.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, fallback);
                metaBuilder.putBitmap(MediaMetadataCompat.METADATA_KEY_ART, fallback);
            }
        }
        mediaSession.setMetadata(metaBuilder.build());
        
        int state = isPlaying ? PlaybackStateCompat.STATE_PLAYING : PlaybackStateCompat.STATE_PAUSED;
        updatePlaybackState(state);
        
        Notification notification = buildUnifiedNotification(name, isPlaying, artwork);
        
        try {
            RadioWidgetProvider.updateWidget(this, name, isPlaying, artwork);
        } catch (Exception e) {
            Log.e(TAG, "Erreur lors de la MAJ du widget", e);
        }

        if (!foregroundStarted) {
            if (Build.VERSION.SDK_INT >= 34) { startForeground(AUTO_NOTIFICATION_ID, notification, android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK); } 
            else { startForeground(AUTO_NOTIFICATION_ID, notification); }
            foregroundStarted = true;
        } else {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(AUTO_NOTIFICATION_ID, notification);
        }
    }

    @Nullable
    private Bitmap downloadBitmap(String urlStr) {
        try {
            String safeUrl = urlStr.replace("http://", "https://");
            HttpURLConnection conn = (HttpURLConnection) new URL(safeUrl).openConnection();
            conn.setConnectTimeout(5000); conn.setReadTimeout(5000);
            InputStream in = conn.getInputStream();
            Bitmap bmp = BitmapFactory.decodeStream(in);
            in.close(); conn.disconnect();
            return bmp;
        } catch (Exception e) { return null; }
    }

    /**
     * v2.5.3: Notify JS/React layer that vehicle audio route disconnected.
     * Sends current station metadata + isPlaying:false so React can sync state.
     */
    private void notifyJsVehicleDisconnected() {
        RadioAutoPlugin plugin = RadioAutoPlugin.getActiveInstance();
        if (plugin == null) { Log.w(TAG, "notifyJsVehicleDisconnected: no active plugin instance"); return; }
        com.getcapacitor.JSObject data = new com.getcapacitor.JSObject();
        if (currentStation != null) {
            data.put("stationId", currentStation.id);
            data.put("name", currentStation.name);
            data.put("logo", currentStation.logo != null ? currentStation.logo : "");
            data.put("streamUrl", currentStation.streamUrl);
            data.put("tags", currentStation.tags != null ? currentStation.tags : "");
            data.put("country", currentStation.country != null ? currentStation.country : "");
        }
        data.put("isPlaying", false);
        plugin.notifyListenersExternal("vehicleDisconnected", data);
        Log.d(TAG, "vehicleDisconnected event sent to JS");
    }

    @Override
    public void onDestroy() {
        activeInstance = null;
        if (noisyReceiverRegistered && noisyReceiver != null) {
            try { unregisterReceiver(noisyReceiver); } catch (Exception ignored) {}
            noisyReceiverRegistered = false;
        }
        cancelBufferingTimeout(); playbackRequestSeq.incrementAndGet(); streamResolverExecutor.shutdownNow(); handler.removeCallbacksAndMessages(null);
        abandonAudioFocus();
        if (foregroundStarted) { stopForeground(true); foregroundStarted = false; }
        player.release(); mediaSession.release();
        super.onDestroy();
    }

    @Nullable @Override
    public BrowserRoot onGetRoot(@NonNull String clientPackageName, int clientUid, @Nullable Bundle rootHints) { return new BrowserRoot(ROOT_ID, null); }

    @Override
    public void onLoadChildren(@NonNull String parentId, @NonNull Result<List<MediaBrowserCompat.MediaItem>> result) {
        switch (parentId) {
            case ROOT_ID: {
                List<MediaBrowserCompat.MediaItem> items = new ArrayList<>();
                items.add(buildBrowsableItem(TOP_STATIONS_ID, "Top Stations", "Les stations les plus populaires"));
                items.add(buildBrowsableItem(FAVORITES_ID, "Mes Favoris", "Vos stations pr\u00e9f\u00e9r\u00e9es"));
                items.add(buildBrowsableItem(RECENTS_ID, "R\u00e9cents", "Derni\u00e8res stations \u00e9cout\u00e9es"));
                result.sendResult(items);
                break;
            }
            case FAVORITES_ID: {
                List<StationData> stations = loadStations(KEY_FAVORITES); stations.sort((a, b) -> a.name.compareToIgnoreCase(b.name)); currentStations = stations;
                if (stations.isEmpty()) { List<MediaBrowserCompat.MediaItem> empty = new ArrayList<>(); empty.add(buildInfoItem("Aucun favori", "Ajoutez des favoris depuis l'app")); result.sendResult(empty); } 
                else { result.sendResult(toMediaItems(stations)); } break;
            }
            case RECENTS_ID: {
                List<StationData> stations = loadStations(KEY_RECENTS); currentStations = stations;
                if (stations.isEmpty()) { List<MediaBrowserCompat.MediaItem> empty = new ArrayList<>(); empty.add(buildInfoItem("Aucune station r\u00e9cente", "\u00c9coutez une station pour la voir ici")); result.sendResult(empty); } 
                else { result.sendResult(toMediaItems(stations)); } break;
            }
            case TOP_STATIONS_ID: { result.detach(); new Thread(() -> { List<StationData> stations = fetchTopStations(25); currentStations = stations; result.sendResult(toMediaItems(stations)); }).start(); break; }
            default: { result.sendResult(new ArrayList<>()); break; }
        }
    }

    @Override
    public void onSearch(@NonNull String query, Bundle extras, @NonNull Result<List<MediaBrowserCompat.MediaItem>> result) {
        result.detach(); new Thread(() -> { List<StationData> stations = searchStations(query, 25); currentStations = stations; result.sendResult(toMediaItems(stations)); }).start();
    }

    private final MediaSessionCompat.Callback mediaSessionCallback = new MediaSessionCompat.Callback() {
        private void notifyJsToToggle() {
            Intent intent = new Intent(BROADCAST_TOGGLE);
            intent.setPackage(getPackageName());
            sendBroadcast(intent);
        }

        @Override public void onPlayFromMediaId(String mediaId, Bundle extras) {
            if (mediaId == null) return;
            String stationId = mediaId.startsWith(STATION_PREFIX) ? mediaId.substring(STATION_PREFIX.length()) : mediaId;
            for (int i = 0; i < currentStations.size(); i++) { if (currentStations.get(i).id.equals(stationId)) { currentIndex = i; playStation(currentStations.get(i)); return; } }
            List<StationData> favorites = loadStations(KEY_FAVORITES); for (int i = 0; i < favorites.size(); i++) { if (favorites.get(i).id.equals(stationId)) { currentStations = favorites; currentIndex = i; playStation(favorites.get(i)); return; } }
            List<StationData> recents = loadStations(KEY_RECENTS); for (int i = 0; i < recents.size(); i++) { if (recents.get(i).id.equals(stationId)) { currentStations = recents; currentIndex = i; playStation(recents.get(i)); return; } }
            new Thread(() -> { StationData station = fetchStationByUuid(stationId); if (station != null) { handler.post(() -> { currentStations = new ArrayList<>(); currentStations.add(station); currentIndex = 0; playStation(station); }); } }).start();
        }
        @Override public void onPrepare() {
            // MA-1: Do NOT auto-play — only restore metadata + PAUSED state
            if (currentStation != null) {
                Uri artUri = (currentStation.logo != null && !currentStation.logo.isEmpty()) ? Uri.parse(currentStation.logo.replace("http://", "https://")) : Uri.parse("android.resource://" + getPackageName() + "/drawable/station_placeholder");
                mediaSession.setMetadata(new MediaMetadataCompat.Builder().putString(MediaMetadataCompat.METADATA_KEY_MEDIA_ID, currentStation.id).putString(MediaMetadataCompat.METADATA_KEY_TITLE, currentStation.name).putString(MediaMetadataCompat.METADATA_KEY_ARTIST, "RadioSphere.be").putString(MediaMetadataCompat.METADATA_KEY_ALBUM, "Live").putString(MediaMetadataCompat.METADATA_KEY_ART_URI, artUri.toString()).putLong(MediaMetadataCompat.METADATA_KEY_DURATION, -1).build());
                startAsForeground(currentStation.name, false);
            }
            updatePlaybackState(PlaybackStateCompat.STATE_PAUSED);
        }
        
        @Override public void onPlay() {
            if (currentStation != null) {
                startAsForeground(currentStation.name, true);
            }
            if (requestAudioFocus()) {
                player.play();
                updatePlaybackState(PlaybackStateCompat.STATE_PLAYING);
            }
            notifyJsToToggle();
        }
        
        @Override public void onPause() {
            player.pause();
            updatePlaybackState(PlaybackStateCompat.STATE_PAUSED);
            if (currentStation != null) startAsForeground(currentStation.name, false);
            notifyJsToToggle();
        }
        
        @Override public void onStop() {
            player.stop(); abandonAudioFocus(); updatePlaybackState(PlaybackStateCompat.STATE_STOPPED);
            if (foregroundStarted) { stopForeground(false); foregroundStarted = false; }
        }
        
        @Override public void onSkipToNext() { if (currentStations.isEmpty()) return; currentIndex = (currentIndex + 1) % currentStations.size(); playStation(currentStations.get(currentIndex)); }
        @Override public void onSkipToPrevious() { if (currentStations.isEmpty()) return; currentIndex = currentIndex - 1 < 0 ? currentStations.size() - 1 : currentIndex - 1; playStation(currentStations.get(currentIndex)); }
        @Override public void onPlayFromSearch(String query, Bundle extras) {
            if (query == null || query.trim().isEmpty()) { List<StationData> favorites = loadStations(KEY_FAVORITES); if (!favorites.isEmpty()) { currentStations = favorites; currentIndex = 0; playStation(favorites.get(0)); } return; }
            String q = query; new Thread(() -> { List<StationData> stations = searchStations(q, 25); if (!stations.isEmpty()) { currentStations = stations; currentIndex = 0; playStation(stations.get(0)); } }).start();
        }
    };

    private final Player.Listener playerListener = new Player.Listener() {
        @Override
        public void onPlaybackStateChanged(int playbackState) {
            switch (playbackState) {
                case Player.STATE_BUFFERING: updatePlaybackState(PlaybackStateCompat.STATE_BUFFERING); startBufferingTimeout(); break;
                case Player.STATE_READY: cancelBufferingTimeout(); triedProtocolFallback = false; reconnectAttempts = 0; cancelReconnect(); if (player.isPlaying()) { updatePlaybackState(PlaybackStateCompat.STATE_PLAYING); if (currentStation != null) startAsForeground(currentStation.name, true); } break;
                case Player.STATE_ENDED: cancelBufferingTimeout(); if (currentStation == null || !scheduleReconnect()) updatePlaybackState(PlaybackStateCompat.STATE_STOPPED); break;
                case Player.STATE_IDLE: cancelBufferingTimeout(); break;
            }
        }
        @Override
        public void onPlayerError(PlaybackException error) {
            cancelBufferingTimeout();
            int code = error.errorCode;
            if (currentStation != null && isRecoverableError(code) && scheduleReconnect()) return;
            if (!triedProtocolFallback && currentStation != null) { tryProtocolFallback(); } else { updatePlaybackState(PlaybackStateCompat.STATE_ERROR); }
        }
        @Override
        public void onIsPlayingChanged(boolean isPlaying) {
            updatePlaybackState(isPlaying ? PlaybackStateCompat.STATE_PLAYING : PlaybackStateCompat.STATE_PAUSED);
            if (currentStation != null) startAsForeground(currentStation.name, isPlaying);
        }
    };

    private void startBufferingTimeout() { cancelBufferingTimeout(); bufferingTimeoutRunnable = () -> { if (currentStation != null && !triedProtocolFallback) tryProtocolFallback(); }; handler.postDelayed(bufferingTimeoutRunnable, STREAM_BUFFER_TIMEOUT_MS); }
    private void cancelBufferingTimeout() { if (bufferingTimeoutRunnable != null) { handler.removeCallbacks(bufferingTimeoutRunnable); bufferingTimeoutRunnable = null; } }
    private void forceResetPlayerForSwitch() { cancelBufferingTimeout(); cancelReconnect(); reconnectAttempts = 0; player.setPlayWhenReady(false); player.pause(); player.stop(); player.clearMediaItems(); updatePlaybackState(PlaybackStateCompat.STATE_STOPPED); }

    private boolean isRecoverableError(int code) {
        switch (code) {
            case PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_FAILED:
            case PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_TIMEOUT:
            case PlaybackException.ERROR_CODE_IO_UNSPECIFIED:
            case PlaybackException.ERROR_CODE_IO_BAD_HTTP_STATUS:
            case PlaybackException.ERROR_CODE_IO_NO_PERMISSION:
            case PlaybackException.ERROR_CODE_PARSING_CONTAINER_MALFORMED:
            case PlaybackException.ERROR_CODE_PARSING_MANIFEST_MALFORMED:
                return true;
            default: return false;
        }
    }
    private boolean scheduleReconnect() {
        if (currentStation == null) return false;
        if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) return false;
        long delay = RECONNECT_BACKOFF_MS[Math.min(reconnectAttempts, RECONNECT_BACKOFF_MS.length - 1)];
        reconnectAttempts++;
        updatePlaybackState(PlaybackStateCompat.STATE_BUFFERING);
        cancelReconnect();
        reconnectRunnable = () -> { if (currentStation == null) return; try { player.stop(); player.clearMediaItems(); player.setMediaItem(MediaItem.fromUri(currentStation.streamUrl)); player.prepare(); player.setVolume(1.0f); player.play(); } catch (Exception e) { Log.e(TAG, "Reconnect failed: " + e.getMessage(), e); } };
        handler.postDelayed(reconnectRunnable, delay);
        return true;
    }
    private void cancelReconnect() { if (reconnectRunnable != null) { handler.removeCallbacks(reconnectRunnable); reconnectRunnable = null; } }

    private void tryProtocolFallback() {
        triedProtocolFallback = true; if (currentStation == null) return;
        String url = currentStation.streamUrl; String fallbackUrl;
        if (url.startsWith("https://")) { fallbackUrl = url.replace("https://", "http://"); } else if (url.startsWith("http://")) { fallbackUrl = url.replace("http://", "https://"); } else { return; }
        handler.post(() -> { forceResetPlayerForSwitch(); player.setMediaItem(MediaItem.fromUri(fallbackUrl)); player.prepare(); player.setVolume(1.0f); player.play(); updatePlaybackState(PlaybackStateCompat.STATE_BUFFERING); });
    }

    private String resolveStreamUrlSafely(String urlStr) { Future<String> future = streamResolverExecutor.submit(() -> resolveStreamUrl(urlStr)); try { return future.get(RESOLVE_TIMEOUT_MS, TimeUnit.MILLISECONDS); } catch (Exception e) { future.cancel(true); return urlStr; } }

    private String resolveStreamUrl(String urlStr) {
        try {
            String resolved = followRedirects(urlStr, 5);
            String contentType = "";
            try { HttpURLConnection headConn = (HttpURLConnection) new URL(resolved).openConnection(); headConn.setRequestMethod("HEAD"); headConn.setConnectTimeout(NETWORK_TIMEOUT_MS); headConn.setReadTimeout(NETWORK_TIMEOUT_MS); headConn.setRequestProperty("User-Agent", USER_AGENT); headConn.setInstanceFollowRedirects(true); contentType = headConn.getContentType(); headConn.disconnect(); if (contentType == null) contentType = ""; contentType = contentType.toLowerCase(); } catch (Exception e) { }
            String lower = resolved.toLowerCase();
            boolean isPls = contentType.contains("audio/x-scpls") || lower.endsWith(".pls") || lower.contains(".pls?");
            boolean isM3u = contentType.contains("audio/mpegurl") || contentType.contains("audio/x-mpegurl") || lower.endsWith(".m3u") || lower.endsWith(".m3u8") || lower.contains(".m3u?");
            if (isM3u) { String fromPlaylist = parseM3uPlaylist(resolved); if (fromPlaylist != null) return fromPlaylist; } else if (isPls) { String fromPlaylist = parsePlsPlaylist(resolved); if (fromPlaylist != null) return fromPlaylist; }
            return resolved;
        } catch (Exception e) { return urlStr; }
    }

    private String followRedirects(String urlStr, int maxRedirects) throws Exception {
        String current = urlStr;
        for (int i = 0; i < maxRedirects; i++) {
            HttpURLConnection conn = (HttpURLConnection) new URL(current).openConnection(); conn.setInstanceFollowRedirects(false); conn.setConnectTimeout(NETWORK_TIMEOUT_MS); conn.setReadTimeout(NETWORK_TIMEOUT_MS); conn.setRequestMethod("HEAD"); conn.setRequestProperty("User-Agent", USER_AGENT); int code;
            try { code = conn.getResponseCode(); } catch (Exception e) { conn.disconnect(); conn = (HttpURLConnection) new URL(current).openConnection(); conn.setInstanceFollowRedirects(false); conn.setConnectTimeout(NETWORK_TIMEOUT_MS); conn.setReadTimeout(NETWORK_TIMEOUT_MS); conn.setRequestMethod("GET"); conn.setRequestProperty("User-Agent", USER_AGENT); code = conn.getResponseCode(); }
            if (code >= 300 && code < 400) { String location = conn.getHeaderField("Location"); conn.disconnect(); if (location == null || location.isEmpty()) break; if (location.startsWith("/")) { URL base = new URL(current); location = base.getProtocol() + "://" + base.getHost() + location; } current = location; } else { conn.disconnect(); break; }
        }
        return current;
    }

    private String parseM3uPlaylist(String urlStr) { try { String content = httpGet(urlStr); for (String line : content.split("\n")) { line = line.trim(); if (!line.isEmpty() && !line.startsWith("#")) return line; } } catch (Exception e) {} return null; }
    private String parsePlsPlaylist(String urlStr) { try { String content = httpGet(urlStr); for (String line : content.split("\n")) { line = line.trim(); if (line.toLowerCase().matches("^file\\d+=.*")) { String url = line.substring(line.indexOf('=') + 1).trim(); if (!url.isEmpty()) return url; } } } catch (Exception e) {} return null; }

    private void playStation(StationData station) {
        currentStation = station; triedProtocolFallback = false; cancelBufferingTimeout(); final int requestSeq = playbackRequestSeq.incrementAndGet(); startAsForeground(station.name, true);
        if (!requestAudioFocus()) { return; }
        new Thread(() -> {
            String resolvedUrl = resolveStreamUrlSafely(station.streamUrl);
            handler.post(() -> {
                if (requestSeq != playbackRequestSeq.get()) return;
                forceResetPlayerForSwitch(); player.setMediaItem(MediaItem.fromUri(resolvedUrl)); player.prepare(); player.setVolume(1.0f); player.play(); updatePlaybackState(PlaybackStateCompat.STATE_BUFFERING);
            });
        }).start();
        Uri artworkUri; if (station.logo != null && !station.logo.isEmpty()) { artworkUri = Uri.parse(station.logo.replace("http://", "https://")); } else { artworkUri = Uri.parse("android.resource://" + getPackageName() + "/drawable/station_placeholder"); }
        MediaMetadataCompat metadata = new MediaMetadataCompat.Builder().putString(MediaMetadataCompat.METADATA_KEY_MEDIA_ID, station.id).putString(MediaMetadataCompat.METADATA_KEY_TITLE, station.name).putString(MediaMetadataCompat.METADATA_KEY_ARTIST, "RadioSphere.be").putString(MediaMetadataCompat.METADATA_KEY_ALBUM, "Live").putString(MediaMetadataCompat.METADATA_KEY_DISPLAY_ICON_URI, artworkUri.toString()).putString(MediaMetadataCompat.METADATA_KEY_ART_URI, artworkUri.toString()).putString(MediaMetadataCompat.METADATA_KEY_ALBUM_ART_URI, artworkUri.toString()).putLong(MediaMetadataCompat.METADATA_KEY_DURATION, -1).build();
        mediaSession.setMetadata(metadata); updatePlaybackState(PlaybackStateCompat.STATE_BUFFERING);
    }

    private void updatePlaybackState(int state) {
        long actions = PlaybackStateCompat.ACTION_PLAY | PlaybackStateCompat.ACTION_PAUSE | PlaybackStateCompat.ACTION_STOP | PlaybackStateCompat.ACTION_PLAY_PAUSE | PlaybackStateCompat.ACTION_SKIP_TO_NEXT | PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS | PlaybackStateCompat.ACTION_PLAY_FROM_SEARCH | PlaybackStateCompat.ACTION_PLAY_FROM_MEDIA_ID;
        PlaybackStateCompat.Builder builder = new PlaybackStateCompat.Builder().setActions(actions).setState(state, PlaybackStateCompat.PLAYBACK_POSITION_UNKNOWN, 1.0f);
        if (state == PlaybackStateCompat.STATE_ERROR) { builder.setErrorMessage(PlaybackStateCompat.ERROR_CODE_APP_ERROR, "Impossible de lire cette station"); }
        mediaSession.setPlaybackState(builder.build());
    }

    private List<StationData> loadStations(String key) { String json = getSharedPreferences(PREFS_NAME, MODE_PRIVATE).getString(key, "[]"); return parseStationsJson(json); }
    private List<StationData> parseStationsJson(String json) { List<StationData> list = new ArrayList<>(); try { JSONArray arr = new JSONArray(json); for (int i = 0; i < arr.length(); i++) { JSONObject obj = arr.getJSONObject(i); String streamUrl = obj.optString("streamUrl", ""); if (!streamUrl.isEmpty()) { list.add(new StationData(obj.optString("id", ""), obj.optString("name", "Unknown"), streamUrl, obj.optString("logo", ""), obj.optString("country", ""), obj.optString("tags", ""))); } } } catch (Exception e) { } return list; }
    private List<StationData> fetchTopStations(int limit) { for (String mirror : API_MIRRORS) { try { return parseApiResponse(httpGet(mirror + "/json/stations/topvote?limit=" + limit + "&hidebroken=true")); } catch (Exception e) { } } return new ArrayList<>(); }
    private StationData fetchStationByUuid(String uuid) { for (String mirror : API_MIRRORS) { try { String url = mirror + "/json/stations/byuuid/" + Uri.encode(uuid); List<StationData> results = parseApiResponse(httpGet(url)); if (!results.isEmpty()) return results.get(0); } catch (Exception e) { } } return null; }
    private List<StationData> searchStations(String query, int limit) { List<StationData> nameResults = new ArrayList<>(); List<StationData> tagResults = new ArrayList<>(); for (String mirror : API_MIRRORS) { try { nameResults = parseApiResponse(httpGet(mirror + "/json/stations/search?name=" + Uri.encode(query) + "&limit=" + limit + "&order=votes&reverse=true&hidebroken=true")); break; } catch (Exception e) {} } for (String mirror : API_MIRRORS) { try { tagResults = parseApiResponse(httpGet(mirror + "/json/stations/search?tag=" + Uri.encode(query) + "&limit=" + limit + "&order=votes&reverse=true&hidebroken=true")); break; } catch (Exception e) {} } java.util.LinkedHashMap<String, StationData> map = new java.util.LinkedHashMap<>(); for (StationData s : nameResults) map.put(s.id, s); for (StationData s : tagResults) if (!map.containsKey(s.id)) map.put(s.id, s); return new ArrayList<>(map.values()); }
    private String httpGet(String urlStr) throws Exception { HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection(); conn.setRequestMethod("GET"); conn.setConnectTimeout(NETWORK_TIMEOUT_MS); conn.setReadTimeout(NETWORK_TIMEOUT_MS); conn.setRequestProperty("User-Agent", USER_AGENT); conn.setInstanceFollowRedirects(true); BufferedReader reader = new BufferedReader(new InputStreamReader(conn.getInputStream())); StringBuilder sb = new StringBuilder(); String line; while ((line = reader.readLine()) != null) sb.append(line).append("\n"); reader.close(); conn.disconnect(); return sb.toString(); }
    private List<StationData> parseApiResponse(String json) { List<StationData> list = new ArrayList<>(); try { JSONArray arr = new JSONArray(json); for (int i = 0; i < arr.length(); i++) { JSONObject obj = arr.getJSONObject(i); String streamUrl = obj.optString("url_resolved", obj.optString("url", "")); if (!streamUrl.isEmpty()) { list.add(new StationData(obj.optString("stationuuid", ""), obj.optString("name", "Unknown"), streamUrl, obj.optString("favicon", ""), obj.optString("country", ""), obj.optString("tags", ""))); } } } catch (Exception e) { } return list; }
    private List<MediaBrowserCompat.MediaItem> toMediaItems(List<StationData> stations) { List<MediaBrowserCompat.MediaItem> items = new ArrayList<>(); for (StationData s : stations) items.add(stationToMediaItem(s)); return items; }
    private MediaBrowserCompat.MediaItem stationToMediaItem(StationData station) { Uri artworkUri; if (station.logo != null && !station.logo.isEmpty()) { artworkUri = Uri.parse(station.logo.replace("http://", "https://")); } else { artworkUri = Uri.parse("android.resource://" + getPackageName() + "/drawable/station_placeholder"); } MediaDescriptionCompat desc = new MediaDescriptionCompat.Builder().setMediaId(STATION_PREFIX + station.id).setTitle(station.name).setSubtitle("RadioSphere.be").setIconUri(artworkUri).build(); return new MediaBrowserCompat.MediaItem(desc, MediaBrowserCompat.MediaItem.FLAG_PLAYABLE); }
    private MediaBrowserCompat.MediaItem buildBrowsableItem(String mediaId, String title, String subtitle) { MediaDescriptionCompat desc = new MediaDescriptionCompat.Builder().setMediaId(mediaId).setTitle(title).setSubtitle(subtitle).build(); return new MediaBrowserCompat.MediaItem(desc, MediaBrowserCompat.MediaItem.FLAG_BROWSABLE); }
    private MediaBrowserCompat.MediaItem buildInfoItem(String title, String subtitle) { MediaDescriptionCompat desc = new MediaDescriptionCompat.Builder().setMediaId("info:" + title).setTitle(title).setSubtitle(subtitle).build(); return new MediaBrowserCompat.MediaItem(desc, MediaBrowserCompat.MediaItem.FLAG_BROWSABLE); }
}
'@
$RadioBrowserServiceJava = $RadioBrowserServiceJava -replace '__PACKAGE__', $ActualPackage
[System.IO.File]::WriteAllText((Join-Path $PackageDir "RadioBrowserService.java"), $RadioBrowserServiceJava, $UTF8NoBOM)

Write-Host "    Tous les fichiers Java generes avec succes!" -ForegroundColor Green

# ===================================================================
# 6.bis -- InAppReviewPlugin.java (Google Play In-App Review API)
# ===================================================================
Write-Host ">>> Generation InAppReviewPlugin.java..." -ForegroundColor Yellow
$InAppReviewJava = @'
package __PACKAGE__;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import com.google.android.play.core.review.ReviewInfo;
import com.google.android.play.core.review.ReviewManager;
import com.google.android.play.core.review.ReviewManagerFactory;
import com.google.android.gms.tasks.Task;

@CapacitorPlugin(name = "InAppReviewPlugin")
public class InAppReviewPlugin extends Plugin {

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
                    ret.put("shown", true);
                    call.resolve(ret);
                });
            });
        } catch (Exception e) {
            call.reject("In-App Review failed: " + e.getMessage(), e);
        }
    }
}
'@
$InAppReviewJava = $InAppReviewJava -replace '__PACKAGE__', $ActualPackage
[System.IO.File]::WriteAllText((Join-Path $PackageDir "InAppReviewPlugin.java"), $InAppReviewJava, $UTF8NoBOM)
Write-Host "    InAppReviewPlugin.java cree" -ForegroundColor DarkGray


# ===================================================================
# 7. Patch MainActivity.java -- WebView + NotificationChannel + Plugins
# ===================================================================
$MainAct = Get-ChildItem -Path "android/app/src/main/java" -Filter "MainActivity.java" -Recurse | Select-Object -First 1
if ($MainAct) {
    Write-Host ">>> Patch Java MainActivity..." -ForegroundColor Yellow
    $Java = Get-Content $MainAct.FullName -Raw

    if ($Java -notmatch 'RadioAutoPlugin') { $Java = $Java -replace '(import .+BridgeActivity;)', "`$1`nimport $ActualPackage.RadioAutoPlugin;" }
    if ($Java -notmatch 'CastPlugin') { $Java = $Java -replace '(import .+BridgeActivity;)', "`$1`nimport $ActualPackage.CastPlugin;" }
    if ($Java -notmatch 'BillingPlugin') { $Java = $Java -replace '(import .+BridgeActivity;)', "`$1`nimport $ActualPackage.BillingPlugin;" }
    if ($Java -notmatch 'InAppReviewPlugin') { $Java = $Java -replace '(import .+BridgeActivity;)', "`$1`nimport $ActualPackage.InAppReviewPlugin;" }

    $OnCreatePatch = @"
  @Override
  public void onCreate(android.os.Bundle savedInstanceState) {
    registerPlugin(RadioAutoPlugin.class);
    registerPlugin(CastPlugin.class);
    registerPlugin(BillingPlugin.class);
    registerPlugin(InAppReviewPlugin.class);
    super.onCreate(savedInstanceState);
    if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
        android.app.NotificationManager nm = (android.app.NotificationManager) getSystemService(android.content.Context.NOTIFICATION_SERVICE);
        android.app.NotificationChannel autoChannel = new android.app.NotificationChannel(
            "radio_auto_playback", "RadioSphere.be Playback", android.app.NotificationManager.IMPORTANCE_LOW);
        autoChannel.setShowBadge(false);
        autoChannel.setDescription("Notification pour la lecture RadioSphere.be");
        autoChannel.enableVibration(false);
        nm.createNotificationChannel(autoChannel);
    }
  }

  @Override
  public void onResume() {
    super.onResume();
    if (getBridge() != null && getBridge().getWebView() != null) {
        android.webkit.WebSettings s = getBridge().getWebView().getSettings();
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(android.webkit.WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
    }
  }
"@
    $Java = $Java -replace '(?s)\s*@Override\s*public void onCreate\(android\.os\.Bundle[^}]*}\s*}\s*}', ''
    $Java = $Java -replace '(?s)\s*@Override\s*public void onResume\(\).*?}\s*}', ''
    $Java = $Java -replace '(public class MainActivity extends BridgeActivity \{)', "`$1`n$OnCreatePatch"
    [System.IO.File]::WriteAllText($MainAct.FullName, $Java, $UTF8NoBOM)
} else {
    Write-Host "    ERREUR: MainActivity.java introuvable !" -ForegroundColor Red
}

# ===================================================================
# 8. Sync final et Ouverture
# ===================================================================
npx cap sync

Write-Host ""
Write-Host ">>> Ouverture d'Android Studio..." -ForegroundColor Cyan
npx cap open android

Write-Host ""
Write-Host "============================================================" -ForegroundColor Green
Write-Host ">>> Script v1.3.3 Termine !" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host ""
