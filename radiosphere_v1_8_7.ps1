# radiosphere_v1_8_7.ps1
# Radio Sphere -- Build Android complet (telephone, Android Auto, Google TV / Android TV)
# Version 1.8.7 (VersionCode 50)
#
# Ce fichier ne decrit que le build courant.
# Historique detaille de toutes les versions : VERSIONS.md (racine du depot).
# Anciens scripts : dossier archives/ (lecture seule, ne jamais les relancer ni les modifier).
#
# USAGE :
#   .\radiosphere_v1_8_7.ps1   -> Build complet (clone + build web + projet Android + icones + ouvre Android Studio)
#
# ETAPES :
#   1.  Clone du depot GitHub et configuration Capacitor
#   2.  Dependances (Capacitor fige sur $CapacitorMajor), medias CDN inclus localement, build web
#   3.  Ressources Android : icones de notification, banniere TV, XML Android Auto / reseau, widgets
#   4.  Manifest : permissions, Google TV, services, widgets, reveil radio, App Links
#   5.  Gradle : dependances natives, version, obscurcissement R8 + proguard-rules.pro
#   6.  Fichiers Java : copies depuis android-auto/ + plugins generes (Billing, In-App Review, Cast)
#   7.  Patch de MainActivity (plugins, canal de notification, touche OK de la telecommande, widget)
#   8.  Synchronisation Capacitor, injection des icones, ouverture d'Android Studio, liste de tests
#
# REGLES A NE PAS CASSER :
#   - Jamais ACCESS_FINE_LOCATION, USE_EXACT_ALARM ni USE_FULL_SCREEN_INTENT (regles Google Play).
#   - Google TV : chaque uses-feature reste en required="false" (sinon l'app disparait des TV).
#   - Un nouveau fichier natif = sa copie ici + son entree manifest + son registerPlugin.
#
# ICONES : place tes icones validees dans docs/ICONES_APP/ du repo GitHub
# (meme arborescence que android/app/src/main/res/ : mipmap-*, drawable, values, etc.).
# Le script les copie automatiquement avant l'ouverture d'Android Studio,
# en ecrasant le contenu de android/app/src/main/res/.
# =====================================================================
# GOOGLE PLAY VERSION -- Incrementer $VersionCode a chaque envoi sur le Play Store
# =====================================================================

$VersionCode = 50
$VersionName = "1.8.7"
$CapacitorMajor = 8   # version majeure de Capacitor du projet (package.json)
$RepoUrl = "https://github.com/Mrbender7/radiosphere-app"
$ProjectFolder = "radiosphere-1.8.7 (version 50) - RadioSphere"
$UTF8NoBOM = New-Object System.Text.UTF8Encoding($False)


Write-Host ">>> Lancement du Build v1.8.7 (50) - Optimisation R8 et memoire" -ForegroundColor Cyan

if (Test-Path $ProjectFolder) { Remove-Item -Recurse -Force $ProjectFolder }
git clone $RepoUrl $ProjectFolder
if ($LASTEXITCODE -ne 0 -or !(Test-Path $ProjectFolder)) { Write-Host "ERREUR: clonage du depot impossible. Build arrete." -ForegroundColor Red; exit 1 }
cd $ProjectFolder
[System.Environment]::CurrentDirectory = (Get-Location).Path

# ===================================================================
# 1. Config Capacitor
# ===================================================================
Write-Host ">>> Configuration Capacitor..." -ForegroundColor Yellow
$ConfigJSON = @"
{
  "appId": "com.fhm.radiosphere",
  "appName": "Radio Sphere",
  "webDir": "dist",
  "server": { "androidScheme": "https", "allowNavigation": ["*"] }
}
"@
[System.IO.File]::WriteAllText((Join-Path (Get-Location).Path "capacitor.config.json"), $ConfigJSON, $UTF8NoBOM)

# ===================================================================
# 2. Patch TS In-App Review + Installation et Build
# ===================================================================
Write-Host ">>> Patch TS In-App Review (fallback Play Store natif garanti)..." -ForegroundColor Yellow
$InAppReviewTs = @'
import { registerPlugin, Capacitor } from "@capacitor/core";
import { Browser } from "@capacitor/browser";

export interface InAppReviewPluginInterface {
  requestReview(): Promise<{ shown: boolean; error?: string }>;
  openStoreListing(): Promise<{ opened: boolean; url: string }>;
}

const InAppReviewPlugin = registerPlugin<InAppReviewPluginInterface>("InAppReviewPlugin");

const PACKAGE_ID = "com.fhm.radiosphere";
const PLAY_STORE_WEB = `https://play.google.com/store/apps/details?id=${PACKAGE_ID}`;

export async function openPlayStoreRating(): Promise<void> {
  if (Capacitor.getPlatform() === "android") {
    try {
      await InAppReviewPlugin.openStoreListing();
      return;
    } catch (err) {
      console.warn("[InAppReview] Native Play Store intent failed:", err);
    }

    try {
      await Browser.open({ url: PLAY_STORE_WEB });
      return;
    } catch (err) {
      console.warn("[InAppReview] Browser.open failed:", err);
    }
  }
  try {
    window.open(PLAY_STORE_WEB, "_blank", "noopener,noreferrer");
  } catch {
    window.location.href = PLAY_STORE_WEB;
  }
}

export async function triggerInAppReview(): Promise<void> {
  await openPlayStoreRating();
}

export default InAppReviewPlugin;
'@
[System.IO.File]::WriteAllText((Join-Path (Get-Location).Path "src/plugins/InAppReviewPlugin.ts"), $InAppReviewTs, $UTF8NoBOM)

Write-Host ">>> Installation des dependances et build..." -ForegroundColor Yellow
# Capacitor reste sur la version majeure du projet : sans numero, npm prend la derniere,
# incompatible avec @capacitor/core du projet -> pas de projet Gradle.
$Cap = "^$CapacitorMajor.0.0"
npm install --legacy-peer-deps
if ($LASTEXITCODE -ne 0) { Write-Host "ERREUR: npm install a echoue. Build arrete." -ForegroundColor Red; exit 1 }
npm install "@capacitor/core@$Cap" "@capacitor/cli@$Cap" "@capawesome-team/capacitor-android-foreground-service@$Cap" "@capacitor/app@$Cap" "@capacitor/browser@$Cap" "@capacitor/local-notifications@$Cap" "@capacitor/filesystem@$Cap" "@capacitor/share@$Cap" --legacy-peer-deps
if ($LASTEXITCODE -ne 0) { Write-Host "ERREUR: installation des modules Capacitor echouee. Build arrete." -ForegroundColor Red; exit 1 }
# Les URLs CDN relatives ne sont pas servies par le localhost de Capacitor.
# Materialiser les medias dans le clone avant compilation ; sources CDN intactes.
Write-Host ">>> Inclusion de l'animation dans le build Android..." -ForegroundColor Yellow
$PlayerMediaDir = "public/player-animation"
New-Item -ItemType Directory -Path $PlayerMediaDir -Force | Out-Null
foreach ($MediaName in @("radio-listening-loop.webm", "radio-listening-poster.webp", "radio-sphere-transparent.png", "welcome-radio-sphere.png", "podcast-sphere-transparent.png", "station-placeholder.webp", "timeback-cassette-shell.webp", "timeback-button-transparent.png", "player-play.webp", "player-pause.png", "player-equalizer.png")) {
    $PointerPath = "src/assets/$MediaName.asset.json"
    if (!(Test-Path $PointerPath)) { Write-Host "ERREUR: $PointerPath absent. Verifier la synchronisation GitHub." -ForegroundColor Red; exit 1 }
    $Pointer = Get-Content $PointerPath -Raw -Encoding UTF8 | ConvertFrom-Json
    $MediaUrl = [string]$Pointer.url
    if ($MediaUrl.StartsWith("/__l5e/assets-v1/")) { $MediaUrl = "https://radiosphere1.lovable.app$MediaUrl" }
    if (!$MediaUrl.StartsWith("https://")) { Write-Host "ERREUR: URL de media invalide." -ForegroundColor Red; exit 1 }
    try {
        Invoke-WebRequest -Uri $MediaUrl -UserAgent "Mozilla/5.0" -OutFile "$PlayerMediaDir/$MediaName" -UseBasicParsing -ErrorAction Stop
        if ((Get-Item "$PlayerMediaDir/$MediaName").Length -ne [long]$Pointer.size) { throw "Taille du media incorrecte" }
        if ($MediaName -eq "station-placeholder.webp") {
            # Le televiseur Cast ne peut pas lire le localhost de Capacitor.
            $Pointer | Add-Member -MemberType NoteProperty -Name publicUrl -Value $MediaUrl -Force
        }
        $Pointer.url = "/player-animation/$MediaName"
        [System.IO.File]::WriteAllText((Resolve-Path $PointerPath), ($Pointer | ConvertTo-Json -Depth 10), $UTF8NoBOM)
        Write-Host "    [OK] $MediaName inclus localement" -ForegroundColor Green
    } catch { Write-Host "ERREUR: telechargement du media impossible : $_. Build arrete." -ForegroundColor Red; exit 1 }
}

npm run build
if ($LASTEXITCODE -ne 0) { Write-Host "ERREUR: npm run build a echoue. Build arrete." -ForegroundColor Red; exit 1 }
npm install "@capacitor/android@$Cap" --legacy-peer-deps
if ($LASTEXITCODE -ne 0) { Write-Host "ERREUR: installation de @capacitor/android echouee. Build arrete." -ForegroundColor Red; exit 1 }
npx cap add android
if (!(Test-Path "android/app/build.gradle") -or !(Test-Path "android/gradlew")) {
    Write-Host "ERREUR: le projet Android n'a pas ete cree (android/app/build.gradle absent)." -ForegroundColor Red
    Write-Host "        Android Studio ne reconnaitrait pas le dossier. Build arrete." -ForegroundColor Red
    exit 1
}

# ===================================================================
# 3. Generation des icones de notification
# ===================================================================
Write-Host ">>> Generation des icones de notification (fallback)..." -ForegroundColor Yellow

$sizes = @{ "mdpi"=24; "hdpi"=36; "xhdpi"=48; "xxhdpi"=72; "xxxhdpi"=96 }
foreach ($density in $sizes.Keys) {
    $dir = "android/app/src/main/res/drawable-$density"
    if (!(Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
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
if (!(Test-Path $DrawablePath)) { New-Item -ItemType Directory -Path $DrawablePath -Force | Out-Null }
$FallbackSrc = "android/app/src/main/res/mipmap-mdpi/ic_launcher.png"
if (Test-Path $FallbackSrc) {
    Copy-Item $FallbackSrc "$DrawablePath/ic_notification.png" -Force
    Write-Host "    Fallback drawable/ic_notification.png OK" -ForegroundColor DarkGray
}

# Artwork par defaut des stations sans logo (notification, Android Auto, widget)
$PlaceholderSrc = "android-auto/res/drawable/station_placeholder.jpg"
if (Test-Path $PlaceholderSrc) {
    Copy-Item $PlaceholderSrc "$DrawablePath/station_placeholder.jpg" -Force
    Write-Host "    station_placeholder.jpg copie dans drawable/" -ForegroundColor Green
} else {
    Write-Host "    ATTENTION: station_placeholder.jpg introuvable dans android-auto/res/drawable/" -ForegroundColor Red
}

# Google TV : banniere de l'ecran d'accueil (320x180, obligatoire pour LEANBACK_LAUNCHER)
$TvBannerSrc = "android-auto/res/drawable-xhdpi/tv_banner.png"
$TvBannerDir = "android/app/src/main/res/drawable-xhdpi"
if (!(Test-Path $TvBannerDir)) { New-Item -ItemType Directory -Path $TvBannerDir -Force | Out-Null }
if (Test-Path $TvBannerSrc) {
    Copy-Item $TvBannerSrc "$TvBannerDir/tv_banner.png" -Force
    Write-Host "    [OK] TV : tv_banner.png copie dans drawable-xhdpi/" -ForegroundColor Green
} else {
    Write-Host "    [ERREUR] TV : tv_banner.png introuvable dans android-auto/res/drawable-xhdpi/" -ForegroundColor Red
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
# 3d. Generation des layouts et metadonnees des widgets (Lecture + Reveil)
# ===================================================================
Write-Host ">>> Generation des layouts des widgets (Lecture + Reveil)..." -ForegroundColor Yellow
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
        android:text="Radio Sphere"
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

$AlarmWidgetXml = @'
<?xml version="1.0" encoding="utf-8"?>
<RelativeLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="#1A1A2E"
    android:padding="12dp">

    <TextView
        android:id="@+id/widget_alarm_title"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_alignParentLeft="true"
        android:layout_alignParentTop="true"
        android:layout_toLeftOf="@+id/widget_alarm_toggle"
        android:text="Radio alarm"
        android:textColor="#D4D4D8"
        android:textSize="12sp"
        android:maxLines="1"
        android:ellipsize="end" />

    <Button
        android:id="@+id/widget_alarm_toggle"
        android:layout_width="72dp"
        android:layout_height="40dp"
        android:layout_alignParentRight="true"
        android:layout_alignParentTop="true"
        android:background="#2D2D44"
        android:text="Off"
        android:textColor="#D4D4D8"
        android:textSize="12sp"
        android:textStyle="bold" />

    <TextView
        android:id="@+id/widget_alarm_time"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_below="@+id/widget_alarm_title"
        android:layout_alignParentLeft="true"
        android:layout_marginTop="3dp"
        android:text="--:--"
        android:textColor="#FFFFFF"
        android:textSize="26sp"
        android:textStyle="bold" />

    <TextView
        android:id="@+id/widget_alarm_days"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_below="@+id/widget_alarm_time"
        android:layout_alignParentLeft="true"
        android:layout_toLeftOf="@+id/widget_alarm_toggle"
        android:text="Off"
        android:textColor="#D4D4D8"
        android:textSize="12sp"
        android:maxLines="1"
        android:ellipsize="end" />

    <TextView
        android:id="@+id/widget_alarm_station"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_below="@+id/widget_alarm_days"
        android:layout_alignParentLeft="true"
        android:layout_toLeftOf="@+id/widget_alarm_toggle"
        android:layout_marginTop="3dp"
        android:text="Radio Sphere"
        android:textColor="#FFFFFF"
        android:textSize="14sp"
        android:textStyle="bold"
        android:maxLines="1"
        android:ellipsize="end" />
</RelativeLayout>
'@
[System.IO.File]::WriteAllText((Join-Path (Get-Location).Path "$LayoutDir/widget_alarm_layout.xml"), $AlarmWidgetXml, $UTF8NoBOM)

$AlarmWidgetInfo = @'
<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="250dp"
    android:minHeight="90dp"
    android:updatePeriodMillis="0"
    android:initialLayout="@layout/widget_alarm_layout"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen">
</appwidget-provider>
'@
[System.IO.File]::WriteAllText((Join-Path (Get-Location).Path "$XmlDir/widget_alarm_info.xml"), $AlarmWidgetInfo, $UTF8NoBOM)


# ===================================================================
# 4. MANIFEST -- Permissions + Google TV + Services + Android Auto + Cast + Widgets + Reveil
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
        "com.android.vending.BILLING",
        "android.permission.SCHEDULE_EXACT_ALARM",
        "android.permission.RECEIVE_BOOT_COMPLETED"
    )
    $PermsToAdd = ""
    foreach ($perm in $PermsList) {
        if ($ManifestContent -notmatch [regex]::Escape($perm)) {
            $PermsToAdd += "    <uses-permission android:name=`"$perm`" />`n"
        }
    }

    # Localisation : jamais la position precise (regle Google Play "Minimum Scope Location").
    # Approximative uniquement pour la recherche Chromecast sur Android 12 et moins.
    if ($ManifestContent -notmatch 'ACCESS_COARSE_LOCATION') {
        $PermsToAdd += '    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" android:maxSdkVersion="32" />' + "`n"
    }
    if ($ManifestContent -notmatch 'ACCESS_FINE_LOCATION') {
        $PermsToAdd += '    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" tools:node="remove" />' + "`n"
    }
    if ($ManifestContent -notmatch 'xmlns:tools') {
        $ManifestContent = $ManifestContent -replace '<manifest', '<manifest xmlns:tools="http://schemas.android.com/tools"'
    }
    if ($ManifestContent -notmatch 'NEARBY_WIFI_DEVICES') {
        $PermsToAdd += '    <uses-permission android:name="android.permission.NEARBY_WIFI_DEVICES" android:usesPermissionFlags="neverForLocation" />' + "`n"
    }
    if ($PermsToAdd.Length -gt 0) {
        $ManifestContent = $ManifestContent -replace '(<manifest[^>]*>)', "`$1`n$PermsToAdd"
    }

    # --- Google TV : rien de materiel n'est obligatoire (sinon Google Play masque l'app sur les TV) ---
    $TvFeatures = @(
        "android.software.leanback",
        "android.hardware.touchscreen",
        "android.hardware.location",
        "android.hardware.location.gps",
        "android.hardware.location.network",
        "android.hardware.wifi",
        "android.hardware.bluetooth",
        "android.hardware.microphone"
    )
    $FeaturesToAdd = ""
    foreach ($feature in $TvFeatures) {
        if ($ManifestContent -notmatch ('uses-feature android:name="' + [regex]::Escape($feature) + '"')) {
            $FeaturesToAdd += '    <uses-feature android:name="' + $feature + '" android:required="false" />' + "`n"
        }
    }
    if ($FeaturesToAdd.Length -gt 0) {
        $ManifestContent = $ManifestContent -replace '(<manifest[^>]*>)', "`$1`n$FeaturesToAdd"
    }
    if ($ManifestContent -notmatch 'android:banner=') { $ManifestContent = $ManifestContent -replace '<application', '<application android:banner="@drawable/tv_banner"' }
    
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

    <receiver android:name=".AlarmWidgetProvider" android:exported="true">
        <intent-filter>
            <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
        </intent-filter>
        <meta-data android:name="android.appwidget.provider" android:resource="@xml/widget_alarm_info" />
    </receiver>

    <!-- Reveil radio Premium -->
    <service android:name=".AlarmService" android:exported="false" android:foregroundServiceType="mediaPlayback" />
    <receiver android:name=".AlarmReceiver" android:exported="false" />
    <receiver android:name=".AlarmBootReceiver" android:exported="true">
        <intent-filter>
            <action android:name="android.intent.action.BOOT_COMPLETED" />
            <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
            <action android:name="android.intent.action.TIME_SET" />
            <action android:name="android.intent.action.TIMEZONE_CHANGED" />
        </intent-filter>
    </receiver>
"@
    $ManifestContent = $ManifestContent -replace '(<application[^>]*>)', "`$1`n$ServiceDecl"

    # Deep link / App Links pour radiosphere.be (autoVerify via assetlinks.json)
    $DeepLinkFilter = @"
            <intent-filter android:autoVerify="true">
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="https" android:host="radiosphere.be" android:path="/" />
            </intent-filter>
"@
    if ($ManifestContent -notmatch 'android:host="radiosphere\.be"') {
        # Injecte juste apres le intent-filter LAUNCHER de la MainActivity
        $ManifestContent = [regex]::Replace(
            $ManifestContent,
            '(?s)(<intent-filter>\s*<action android:name="android\.intent\.action\.MAIN"\s*/>\s*<category android:name="android\.intent\.category\.LAUNCHER"\s*/>\s*</intent-filter>)',
            "`$1`n$DeepLinkFilter",
            1
        )
        Write-Host "    Deep link App Links radiosphere.be injecte" -ForegroundColor DarkGray
    }

    # --- Google TV : entree dans l'ecran d'accueil de la television ---
    $LeanbackFilter = @"
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LEANBACK_LAUNCHER" />
            </intent-filter>
"@
    if ($ManifestContent -notmatch 'LEANBACK_LAUNCHER') {
        $ManifestContent = [regex]::Replace(
            $ManifestContent,
            '(?s)(<intent-filter>\s*<action android:name="android\.intent\.action\.MAIN"\s*/>\s*<category android:name="android\.intent\.category\.LAUNCHER"\s*/>\s*</intent-filter>)',
            "`$1`n$LeanbackFilter",
            1
        )
    }
    if ($ManifestContent -notmatch 'LEANBACK_LAUNCHER') {
        # Secours : juste avant la fin de la premiere activite (MainActivity)
        $ManifestContent = [regex]::Replace($ManifestContent, '(\s*</activity>)', "`n$LeanbackFilter`$1", 1)
    }

    [System.IO.File]::WriteAllText((Join-Path (Get-Location).Path $ManifestPath), $ManifestContent, $UTF8NoBOM)

    # --- Controle Google TV (manifest) ---
    $TvManifestChecks = [ordered]@{
        "entree LEANBACK_LAUNCHER"          = 'android\.intent\.category\.LEANBACK_LAUNCHER'
        "banniere android:banner"           = 'android:banner="@drawable/tv_banner"'
        "leanback facultatif"               = 'uses-feature android:name="android\.software\.leanback" android:required="false"'
        "ecran tactile facultatif"          = 'uses-feature android:name="android\.hardware\.touchscreen" android:required="false"'
        "GPS facultatif"                    = 'uses-feature android:name="android\.hardware\.location\.gps" android:required="false"'
        "Wi-Fi facultatif"                  = 'uses-feature android:name="android\.hardware\.wifi" android:required="false"'
        "entree telephone LAUNCHER intacte" = 'android\.intent\.category\.LAUNCHER"'
    }
    foreach ($check in $TvManifestChecks.GetEnumerator()) {
        if ($ManifestContent -match $check.Value) {
            Write-Host "    [OK] TV : $($check.Key) present dans le manifest" -ForegroundColor Green
        } else {
            Write-Host "    [ERREUR] TV : $($check.Key) ABSENT du manifest" -ForegroundColor Red
        }
    }
    if ($ManifestContent -match 'android:screenOrientation="portrait"') {
        Write-Host "    [ATTENTION] TV : une activite est verrouillee en portrait (a retirer pour la television)" -ForegroundColor Red
    }

    # --- Controle Reveil radio (manifest) ---
    $AlarmManifestChecks = [ordered]@{
        "permission SCHEDULE_EXACT_ALARM"   = 'android\.permission\.SCHEDULE_EXACT_ALARM'
        "permission RECEIVE_BOOT_COMPLETED" = 'android\.permission\.RECEIVE_BOOT_COMPLETED'
        "service AlarmService"              = 'android:name="\.AlarmService"'
        "receiver AlarmReceiver"            = 'android:name="\.AlarmReceiver"'
        "receiver AlarmBootReceiver"        = 'android:name="\.AlarmBootReceiver"'
        "receiver AlarmWidgetProvider"      = 'android:name="\.AlarmWidgetProvider"'
        "ressource widget_alarm_info"       = 'android:resource="@xml/widget_alarm_info"'
    }
    foreach ($check in $AlarmManifestChecks.GetEnumerator()) {
        if ($ManifestContent -match $check.Value) {
            Write-Host "    [OK] Reveil : $($check.Key) present dans le manifest" -ForegroundColor Green
        } else {
            Write-Host "    [ERREUR] Reveil : $($check.Key) ABSENT du manifest" -ForegroundColor Red
        }
    }
    foreach ($forbidden in @('permission\.USE_EXACT_ALARM', 'USE_FULL_SCREEN_INTENT')) {
        if ($ManifestContent -match $forbidden) {
            Write-Host "    [ATTENTION] Reveil : $forbidden present dans le manifest (a retirer, risque de refus Google Play)" -ForegroundColor Red
        }
    }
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

    # --- Sync UpdateModal CURRENT_APP_VERSION + public/version.json (sinon le Shiba "Mise a jour" reste affiche apres install) ---
    Write-Host ">>> Sync UpdateModal + version.json sur $VersionName..." -ForegroundColor Yellow

    $UpdateModalPath = "src/components/UpdateModal.tsx"
    if (Test-Path $UpdateModalPath) {
        $UpdateModalContent = Get-Content $UpdateModalPath -Raw -Encoding UTF8
        $NewModalContent = $UpdateModalContent -replace '(const\s+CURRENT_APP_VERSION\s*=\s*)"[^"]*"', "`${1}`"$VersionName`""
        if ($NewModalContent -ne $UpdateModalContent) {
            [System.IO.File]::WriteAllText((Resolve-Path $UpdateModalPath), $NewModalContent, $UTF8NoBOM)
            Write-Host "    OK: CURRENT_APP_VERSION = $VersionName" -ForegroundColor Green
        } else {
            Write-Host "    INFO: CURRENT_APP_VERSION deja a jour ou pattern introuvable" -ForegroundColor DarkYellow
        }
    } else {
        Write-Host "    WARN: $UpdateModalPath introuvable" -ForegroundColor Red
    }

    $VersionJsonPath = "public/version.json"
    if (Test-Path $VersionJsonPath) {
        $VersionJsonContent = @"
{
  "latestVersion": "$VersionName",
  "releaseNotes": "Version $VersionName (versionCode $VersionCode).",
  "forceUpdate": false
}
"@
        [System.IO.File]::WriteAllText((Resolve-Path $VersionJsonPath), $VersionJsonContent, $UTF8NoBOM)
        Write-Host "    OK: public/version.json -> $VersionName" -ForegroundColor Green
    } else {
        Write-Host "    WARN: $VersionJsonPath introuvable" -ForegroundColor Red
    }

    # --- ProGuard / R8 ---
    # Capacitor genere deja un bloc buildTypes { release { ... } } SANS minifyEnabled :
    # il faut donc patcher ce bloc existant, sinon l'AAB sort non obfusque.
    Write-Host ">>> Gradle: Activation R8 + ProGuard (obscurcissement + mapping.txt)..." -ForegroundColor Yellow

    $ProguardLine = "proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'"

    # Capacitor reference deja proguard-rules.pro : remplacer aussi son fichier
    # Android par defaut, qui desactive l'optimisation, avant toute insertion.
    $GradleContent = $GradleContent -replace 'proguard-android\.txt', 'proguard-android-optimize.txt' 

    if ($GradleContent -match 'buildTypes\s*\{') {
        if ($GradleContent -match 'release\s*\{') {
            # 1) minifyEnabled false -> true
            $GradleContent = $GradleContent -replace 'minifyEnabled\s+false', 'minifyEnabled true'
            # 2) minifyEnabled absent -> insertion dans le bloc release
            if ($GradleContent -notmatch 'minifyEnabled\s+true') {
                $GradleContent = $GradleContent -replace '(release\s*\{)', "`$1`n            minifyEnabled true"
            }
            # 3) shrinkResources
            $GradleContent = $GradleContent -replace 'shrinkResources\s+false', 'shrinkResources true'
            if ($GradleContent -notmatch 'shrinkResources\s+true') {
                $GradleContent = $GradleContent -replace '(minifyEnabled\s+true)', "`$1`n            shrinkResources true"
            }
            # 4) proguardFiles
            if ($GradleContent -notmatch 'proguard-rules\.pro') {
                $GradleContent = $GradleContent -replace '(shrinkResources\s+true)', "`$1`n            $ProguardLine"
            }
        } else {
            $GradleContent = $GradleContent -replace '(buildTypes\s*\{)', @"
`$1
        release {
            minifyEnabled true
            shrinkResources true
            $ProguardLine
        }
"@
        }
    } else {
        $BuildTypesBlock = @"

    buildTypes {
        release {
            minifyEnabled true
            shrinkResources true
            $ProguardLine
        }
    }
"@
        $GradleContent = $GradleContent -replace '(defaultConfig\s*\{[^}]*\})', "`$1`n$BuildTypesBlock"
    }

    # --- proguard-rules.pro : TOUJOURS reecrit (evite les crashs post-obfuscation) ---
    $ProguardPath = "android/app/proguard-rules.pro"
    $ProguardRules = @"
# Radio Sphere -- Regles ProGuard / R8 (generees par le script de build)

# Traces de plantage lisibles via mapping.txt
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
-keepattributes Signature,Exceptions,InnerClasses,EnclosingMethod
-keepattributes *Annotation*,RuntimeVisibleAnnotations,AnnotationDefault

# --- Capacitor : plugins charges par reflexion ---
-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin public class * { *; }
-keep public class * extends com.getcapacitor.Plugin { *; }
-keep class com.capacitorjs.** { *; }
-keep class com.fhm.radiosphere.** { *; }

# --- Pont WebView <-> Java ---
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class * implements android.webkit.WebViewClient { *; }

# --- Lecture audio ---
-keep class com.google.android.exoplayer2.** { *; }
-dontwarn com.google.android.exoplayer2.**
-keep class androidx.media.** { *; }
-keep class androidx.media3.** { *; }
-dontwarn androidx.media3.**
-keep class android.support.v4.media.** { *; }

# --- Chromecast / MediaRouter ---
-keep class com.google.android.gms.cast.** { *; }
-keep class com.google.android.gms.common.** { *; }
-keep class androidx.mediarouter.** { *; }
-keep class * implements com.google.android.gms.cast.framework.OptionsProvider { *; }
-dontwarn com.google.android.gms.**

# --- Google Play Billing + In-App Review ---
-keep class com.android.billingclient.** { *; }
-keep class com.android.vending.billing.** { *; }
-keep class com.google.android.play.core.** { *; }
-dontwarn com.google.android.play.core.**

# --- Serialisation / reflexion (JSON) ---
-keepclassmembers class * {
    public <init>(org.json.JSONObject);
}
-keep class com.google.gson.** { *; }
-dontwarn com.google.gson.**

# --- Enums (utilises par les etats de lecture) ---
-keepclassmembers enum * {
    public static **[] values();
    public static ** valueOf(java.lang.String);
}

# --- Parcelable ---
-keepclassmembers class * implements android.os.Parcelable {
    public static final android.os.Parcelable`$Creator *;
}
"@
    [System.IO.File]::WriteAllText((Join-Path (Get-Location).Path $ProguardPath), $ProguardRules, $UTF8NoBOM)
    Write-Host "    OK: proguard-rules.pro (re)genere" -ForegroundColor Green

    [System.IO.File]::WriteAllText((Join-Path (Get-Location).Path $GradleAppPath), $GradleContent, $UTF8NoBOM)

    # --- Verification explicite de l'etat final ---
    $GradleCheck = Get-Content $GradleAppPath -Raw
    if ($GradleCheck -match 'proguard-android\.txt' -or $GradleCheck -notmatch 'proguard-android-optimize\.txt') {
        Write-Host "    [ERREUR] Fichier Android sans optimisation ou fichier optimise absent. Build arrete." -ForegroundColor Red
        exit 1
    }
    if ($GradleCheck -match 'minifyEnabled\s+true') {
        Write-Host "    [OK] minifyEnabled = true (obscurcissement R8 ACTIF)" -ForegroundColor Green
    } else {
        Write-Host "    [ERREUR] minifyEnabled NON ACTIF -- l'AAB sortira non obfusque !" -ForegroundColor Red
    }
    if ($GradleCheck -match 'shrinkResources\s+true') {
        Write-Host "    [OK] shrinkResources = true" -ForegroundColor Green
    } else {
        Write-Host "    [WARN] shrinkResources non actif" -ForegroundColor Yellow
    }
    if ($GradleCheck -match 'proguard-rules\.pro') {
        Write-Host "    [OK] proguardFiles reference proguard-rules.pro" -ForegroundColor Green
    } else {
        Write-Host "    [ERREUR] proguardFiles absent du bloc release !" -ForegroundColor Red
    }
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

# --- Widget Lecture (copie depuis android-auto/) ---
Write-Host ">>> Copie RadioWidgetProvider.java depuis android-auto/..." -ForegroundColor Yellow
$WidgetSrc = "android-auto/RadioWidgetProvider.java"
if (!(Test-Path $WidgetSrc)) { Write-Host "    ERREUR: $WidgetSrc introuvable" -ForegroundColor Red; exit 1 }
$RadioWidgetProviderJava = [System.IO.File]::ReadAllText((Join-Path (Get-Location).Path $WidgetSrc))
$RadioWidgetProviderJava = $RadioWidgetProviderJava -replace '^package\s+[\w.]+;', "package $ActualPackage;"
[System.IO.File]::WriteAllText((Join-Path $PackageDir "RadioWidgetProvider.java"), $RadioWidgetProviderJava, $UTF8NoBOM)


# --- RadioAutoPlugin.java (copie depuis android-auto/) ---
Write-Host ">>> Copie RadioAutoPlugin.java depuis android-auto/..." -ForegroundColor Yellow
$RapSrc = "android-auto/RadioAutoPlugin.java"
if (!(Test-Path $RapSrc)) { Write-Host "    ERREUR: $RapSrc introuvable" -ForegroundColor Red; exit 1 }
$RadioAutoPluginJava = [System.IO.File]::ReadAllText((Join-Path (Get-Location).Path $RapSrc))
$RadioAutoPluginJava = $RadioAutoPluginJava -replace '^package\s+[\w.]+;', "package $ActualPackage;"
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

# --- CastPlugin.java (copie depuis android-auto/, App ID custom 65257ADB) ---
Write-Host ">>> Copie CastPlugin.java depuis android-auto/..." -ForegroundColor Yellow
$CastSrc = "android-auto/CastPlugin.java"
if (!(Test-Path $CastSrc)) { Write-Host "    ERREUR: $CastSrc introuvable" -ForegroundColor Red; exit 1 }
$CastPluginJava = [System.IO.File]::ReadAllText((Join-Path (Get-Location).Path $CastSrc))
$CastPluginJava = $CastPluginJava -replace '^package\s+[\w.]+;', "package $ActualPackage;"
[System.IO.File]::WriteAllText((Join-Path $PackageDir "CastPlugin.java"), $CastPluginJava, $UTF8NoBOM)

# --- Reveil radio Premium et son widget : 5 fichiers natifs (copie depuis android-auto/) ---
Write-Host ">>> Copie des fichiers du reveil radio depuis android-auto/..." -ForegroundColor Yellow
foreach ($AlarmFile in @("AlarmPlugin.java", "AlarmReceiver.java", "AlarmService.java", "AlarmBootReceiver.java", "AlarmWidgetProvider.java")) {
    $AlarmSrc = "android-auto/$AlarmFile"
    if (!(Test-Path $AlarmSrc)) { Write-Host "    ERREUR: $AlarmSrc introuvable" -ForegroundColor Red; exit 1 }
    $AlarmJava = [System.IO.File]::ReadAllText((Join-Path (Get-Location).Path $AlarmSrc))
    $AlarmJava = $AlarmJava -replace '^package\s+[\w.]+;', "package $ActualPackage;"
    [System.IO.File]::WriteAllText((Join-Path $PackageDir $AlarmFile), $AlarmJava, $UTF8NoBOM)
    if (Test-Path (Join-Path $PackageDir $AlarmFile)) {
        Write-Host "    [OK] Reveil : $AlarmFile copie" -ForegroundColor Green
    } else {
        Write-Host "    [ERREUR] Reveil : $AlarmFile non copie" -ForegroundColor Red
    }
}

# --- Titre en cours : 2 fichiers natifs (copie depuis android-auto/) ---
Write-Host ">>> Copie des fichiers du titre en cours depuis android-auto/..." -ForegroundColor Yellow
foreach ($SongFile in @("IcyMetadataReader.java", "SongTitleCleaner.java")) {
    $SongSrc = "android-auto/$SongFile"
    if (!(Test-Path $SongSrc)) { Write-Host "    ERREUR: $SongSrc introuvable" -ForegroundColor Red; exit 1 }
    $SongJava = [System.IO.File]::ReadAllText((Join-Path (Get-Location).Path $SongSrc))
    $SongJava = $SongJava -replace '^package\s+[\w.]+;', "package $ActualPackage;"
    [System.IO.File]::WriteAllText((Join-Path $PackageDir $SongFile), $SongJava, $UTF8NoBOM)
    if (Test-Path (Join-Path $PackageDir $SongFile)) {
        Write-Host "    [OK] Titre : $SongFile copie" -ForegroundColor Green
    } else {
        Write-Host "    [ERREUR] Titre : $SongFile non copie" -ForegroundColor Red
    }
}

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

# --- RadioBrowserService.java (copie depuis android-auto/) ---
Write-Host ">>> Copie RadioBrowserService.java depuis android-auto/..." -ForegroundColor Yellow
$RbsSrc = "android-auto/RadioBrowserService.java"
if (!(Test-Path $RbsSrc)) { Write-Host "    ERREUR: $RbsSrc introuvable" -ForegroundColor Red; exit 1 }
$RadioBrowserServiceJava = [System.IO.File]::ReadAllText((Join-Path (Get-Location).Path $RbsSrc))
# Le fichier source declare deja "package com.fhm.radiosphere;" -- on le force au cas ou
$RadioBrowserServiceJava = $RadioBrowserServiceJava -replace '^package\s+[\w.]+;', "package $ActualPackage;"
[System.IO.File]::WriteAllText((Join-Path $PackageDir "RadioBrowserService.java"), $RadioBrowserServiceJava, $UTF8NoBOM)

Write-Host "    Tous les fichiers Java generes avec succes!" -ForegroundColor Green

# ===================================================================
# 6.bis -- InAppReviewPlugin.java (Google Play In-App Review API)
# ===================================================================
Write-Host ">>> Generation InAppReviewPlugin.java..." -ForegroundColor Yellow
$InAppReviewJava = @'
package __PACKAGE__;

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
    if ($Java -notmatch 'AlarmPlugin') { $Java = $Java -replace '(import .+BridgeActivity;)', "`$1`nimport $ActualPackage.AlarmPlugin;" }

    $OnCreatePatch = @"
  @Override
  public void onCreate(android.os.Bundle savedInstanceState) {
    registerPlugin(RadioAutoPlugin.class);
    registerPlugin(CastPlugin.class);
    registerPlugin(BillingPlugin.class);
    registerPlugin(InAppReviewPlugin.class);
    registerPlugin(AlarmPlugin.class);
    super.onCreate(savedInstanceState);
    if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
        android.app.NotificationManager nm = (android.app.NotificationManager) getSystemService(android.content.Context.NOTIFICATION_SERVICE);
        android.app.NotificationChannel autoChannel = new android.app.NotificationChannel(
            "radio_auto_playback", "Radio Sphere Playback", android.app.NotificationManager.IMPORTANCE_LOW);
        autoChannel.setShowBadge(false);
        autoChannel.setDescription("Notification pour la lecture Radio Sphere");
        autoChannel.enableVibration(false);
        nm.createNotificationChannel(autoChannel);
    }
  }

  @Override
  public boolean dispatchKeyEvent(android.view.KeyEvent event) {
    // Google TV : signale chaque appui sur OK a la page, sans consommer la touche
    if (event != null && event.getAction() == android.view.KeyEvent.ACTION_UP && !event.isCanceled()) {
        int code = event.getKeyCode();
        if (code == android.view.KeyEvent.KEYCODE_DPAD_CENTER
                || code == android.view.KeyEvent.KEYCODE_ENTER
                || code == android.view.KeyEvent.KEYCODE_NUMPAD_ENTER) {
            RadioAutoPlugin.onRemoteOk();
        }
    }
    return super.dispatchKeyEvent(event);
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

  @Override
  public void onNewIntent(android.content.Intent intent) {
    super.onNewIntent(intent);
    setIntent(intent);
    RadioAutoPlugin.onWidgetIntent(intent);
  }
"@
    $Java = $Java -replace '(?s)\s*@Override\s*public void onCreate\(android\.os\.Bundle[^}]*}\s*}\s*}', ''
    $Java = $Java -replace '(?s)\s*@Override\s*public void onResume\(\).*?}\s*}', ''
    $Java = $Java -replace '(public class MainActivity extends BridgeActivity \{)', "`$1`n$OnCreatePatch"
    [System.IO.File]::WriteAllText($MainAct.FullName, $Java, $UTF8NoBOM)
    if ($Java -match 'RadioAutoPlugin\.onRemoteOk\(\)' -and $Java -match 'super\.dispatchKeyEvent\(event\)') {
        Write-Host "    [OK] TV : touche OK relayee a la page (dispatchKeyEvent)" -ForegroundColor Green
    } else {
        Write-Host "    [ERREUR] TV : relais de la touche OK ABSENT de MainActivity" -ForegroundColor Red
    }
    if ($Java -match 'registerPlugin\(AlarmPlugin\.class\)') {
        Write-Host "    [OK] Reveil : AlarmPlugin enregistre dans MainActivity" -ForegroundColor Green
    } else {
        Write-Host "    [ERREUR] Reveil : AlarmPlugin NON enregistre dans MainActivity" -ForegroundColor Red
    }
} else {
    Write-Host "    ERREUR: MainActivity.java introuvable !" -ForegroundColor Red
}

# ===================================================================
# 8. Sync final et Ouverture
# ===================================================================
npx cap sync
if ($LASTEXITCODE -ne 0) { Write-Host "ERREUR: npx cap sync a echoue. Build arrete." -ForegroundColor Red; exit 1 }

# ===================================================================
# Injection automatique des icones validees depuis docs/ICONES_APP/
# (ecrase android/app/src/main/res/ avec les fichiers du repo)
# ===================================================================
$IconsSource = "docs/ICONES_APP"
$ResTarget   = "android/app/src/main/res"

Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ">>> Injection des icones depuis $IconsSource" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

# Nettoyage strict des anciens ic_launcher pour eviter Duplicate resources (.webp de Capacitor, etc.)
Write-Host "  [CLEAN] Suppression des anciens ic_launcher* dans les mipmap et drawable..." -ForegroundColor DarkGray
Remove-Item -Path "$ResTarget/mipmap-*/ic_launcher*.*" -Force -ErrorAction SilentlyContinue
Remove-Item -Path "$ResTarget/drawable/ic_launcher_background.*" -Force -ErrorAction SilentlyContinue

if (Test-Path $IconsSource) {
    $IconFiles = Get-ChildItem -Path $IconsSource -Recurse -File
    if ($IconFiles.Count -eq 0) {
        Write-Host "  [WARN] $IconsSource est vide -- aucune icone copiee." -ForegroundColor Yellow
    } else {
        Copy-Item -Path (Join-Path $IconsSource "*") -Destination $ResTarget -Recurse -Force
        Write-Host "  [OK]   $($IconFiles.Count) fichier(s) copie(s) dans $ResTarget" -ForegroundColor Green
    }
} else {
    Write-Host "  [SKIP] Dossier $IconsSource introuvable dans le repo -- icones par defaut conservees." -ForegroundColor Yellow
    Write-Host "         Cree docs/ICONES_APP/ dans le repo GitHub avec la meme arborescence que res/" -ForegroundColor DarkGray
    Write-Host "         (mipmap-*, drawable, values, etc.) pour automatiser l'injection." -ForegroundColor DarkGray
}


Write-Host ""
Write-Host ">>> Ouverture d'Android Studio..." -ForegroundColor Cyan
npx cap open android

Write-Host ""
Write-Host "============================================================" -ForegroundColor Green
Write-Host ">>> Script v1.8.7 Termine !" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host ""

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ">>> OBSCURCISSEMENT (R8) - A FAIRE APRES LE BUILD" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  1. Dans Android Studio : Build > Generate Signed Bundle / APK > Android App Bundle (release)."
Write-Host "  2. Le fichier de desobscurcissement se trouve ici :" -ForegroundColor Yellow
Write-Host "     android/app/build/outputs/mapping/release/mapping.txt" -ForegroundColor Yellow
Write-Host "     -> a envoyer dans la Play Console (Qualite > Plantages et ANR > Fichiers de desobscurcissement)."
Write-Host "  3. TESTER l'AAB/APK release obfusque avant envoi :" -ForegroundColor Yellow
Write-Host "     lecture audio, Chromecast, Android Auto, achats Premium, egaliseur."
Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ">>> REVEIL RADIO PREMIUM - TESTS A FAIRE SUR LE TELEPHONE" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  1. Reglages > Reveil radio : activer -> Android demande 'Alarmes et rappels'."
Write-Host "  2. Reveil dans 2 min, app FERMEE et ecran eteint : la radio demarre, le volume monte."
Write-Host "  3. Notification : boutons Arreter et Repeter (snooze), aussi sur l'ecran verrouille."
Write-Host "  4. Mode avion + reveil : la sonnerie du telephone prend le relais apres 20 s."
Write-Host "  5. Redemarrer le telephone avec un reveil actif : il doit sonner quand meme"
Write-Host "     (Xiaomi/Redmi : autoriser le demarrage automatique de l'app)."
Write-Host "  6. Reveil repete (ex. lun-ven) : apres la sonnerie, le prochain jour est bien arme."
Write-Host "  7. App ouverte pendant la sonnerie : bandeau Arreter / Repeter / Continuer l'ecoute."
Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ">>> TITRE EN COURS + HISTORIQUE - TESTS A FAIRE SUR LE TELEPHONE" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  1. Lancer une radio musicale : la chanson apparait sous le nom de la station"
Write-Host "     (mini lecteur + plein ecran) en moins de 30 s."
Write-Host "  2. Notification et ecran verrouille : chanson en ligne 1, station en ligne 2."
Write-Host "  3. App en arriere-plan, ecran eteint, attendre un changement de chanson :"
Write-Host "     la notification suit."
Write-Host "  4. Radio parlee / sans titre : affichage identique a avant (genres, nom de la station)."
Write-Host "  5. Pause puis lecture, changement de station : pas d'ancien titre qui reste affiche."
Write-Host "  6. TimeBack Machine en differe : le titre disparait ; retour au direct : il revient."
Write-Host "  7. Reglages > Titre des chansons : couper l'interrupteur -> plus de titre nulle part."
Write-Host "  8. Premium : bouton historique du plein ecran -> liste, Copier / YouTube / Spotify /"
Write-Host "     Relancer la station. Non-Premium : cadenas -> fenetre Premium."
Write-Host "  9. Android Auto : titre long + changement de chanson puis de station."
Write-Host "     Le defilement est gere par Android Auto / le vehicule, pas par le lecteur web."
Write-Host " 10. Mini lecteur + plein ecran : chanson longue defile, chanson courte immobile."
Write-Host "     Tester gratuit/Premium, rotation et preference systeme de reduction des animations."
Write-Host " 11. Reglages sur telephone : Radio Sphere sur une ligne, sous-titre aligne aux cartes."
Write-Host "     Tester aussi avec la taille de texte Android agrandie."
Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ">>> GOOGLE TV - TESTS A FAIRE" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  A. TELEPHONE D'ABORD (rien ne doit avoir change) :"
Write-Host "     lecture, mini lecteur, plein ecran, Chromecast, Android Auto, reveil, achat Premium,"
Write-Host "     barre du bas, touche Retour."
Write-Host "  B. EMULATEUR GOOGLE TV (Android Studio > Device Manager > TV > Google TV 1080p) :"
Write-Host "     1. La banniere Radio Sphere apparait sur l'ecran d'accueil de la TV."
Write-Host "     2. Menu vertical a gauche, pas de barre du bas, halo bleu-violet sur la selection."
Write-Host "     3. Tout parcourir aux fleches + OK : Accueil, Recherche (clavier TV), Favoris, Reglages."
Write-Host "     4. Lecteur plein ecran en paysage ; TimeBack, egaliseur, historique ; Retour ferme chaque fenetre."
Write-Host "     5. Retour sur l'accueil : fenetre de confirmation de sortie."
Write-Host "     6. Absents sur TV : Chromecast, reveil, import/export, partage, Android Auto, replay / podcast."
Write-Host "     (Les titres de chansons ne s'affichent pas dans l'emulateur : c'est normal.)"
Write-Host "  C. VRAIE TV / BOITIER GOOGLE TV (ex. Peaq PGS4000) :"
Write-Host "     1. Son, titres en direct, touche Lecture/Pause de la telecommande, retour a l'ecran"
Write-Host "        d'accueil TV pendant la lecture, achat Premium, veille."
Write-Host "     2. Clavier : ferme tant qu'on n'appuie pas sur OK dans une zone de texte ; OK sur la"
Write-Host "        recherche, le filtre genre et les champs des favoris ouvre le clavier du televiseur,"
Write-Host "        sans message technique, meme si la premiere ouverture prend plus de 1 s."
Write-Host "     3. Economiseur d'ecran de la TV qui demarre pendant la lecture (le son doit continuer)."
Write-Host "     4. Fleche droite sur une station = coeur (puis trois points en favoris), encore a droite"
Write-Host "        = mini-lecteur, haut ou gauche = retour ; categories de l'accueil selectionnables ;"
Write-Host "        bouton Plus de stations atteignable avec le mini-lecteur affiche."
Write-Host "  D. PLAY CONSOLE : Configuration avancee > Facteurs de forme > ajouter Android TV,"
Write-Host "     banniere TV 1280x720 + capture 1920x1080, test interne d'abord."
Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ">>> TELEPHONE - AUTRES POINTS A VERIFIER" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  1. TimeBack Machine : les deux bobines tournent des que la radio joue (plus vite en"
Write-Host "     enregistrement), s'arretent sur place en pause ; aucun flash en revenant au plein ecran."
Write-Host "  2. Plein ecran : animation carree ; pause fige l'image, lecture reprend ; titre court immobile."
Write-Host "  3. Chromecast sur Android 13+ : les appareils apparaissent sans autorisation de localisation ;"
Write-Host "     dans Play Console, l'AAB ne doit pas lister la localisation precise."
Write-Host "  4. Egaliseur : modale centree opaque, fermeture et bandes conservees."
Write-Host "  5. Bouton i de l'artwork : informations Radio Browser, fermeture et retour au lecteur."
Write-Host "  5. Trois points d'un favori (ex. France Inter) -> encart replay / podcast ; le bouton ouvre"
Write-Host "     Podcast Sphere ou sa fiche Google Play ; la liste des favoris ne remonte pas en haut."
Write-Host "  6. Widget Lecture : pause a chaud, reprise de la derniere station app fermee, logo a jour."
Write-Host "     Widget Reveil (Premium) : heure, jours, station, activation / desactivation."
Write-Host "  7. Stations sans logo : meme sphere dans l'app, la notification, le widget et Chromecast."
Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ">>> ANDROID AUTO - TESTS A FAIRE (voiture ou Desktop Head Unit)" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  1. Au demarrage, rien ne joue seul ; Lecture lance vraiment la derniere station."
Write-Host "  2. Pause puis lecture fonctionnent ; suivant / precedent au volant des le premier ecran."
Write-Host "  3. Une station choisie sur le telephone pendant la connexion sort par la voiture."
Write-Host "  4. En cas de souci : adb logcat -s RadioSphereAA."
Write-Host ""
$MappingPath = "android/app/build/outputs/mapping/release/mapping.txt"
if (Test-Path $MappingPath) {
    Copy-Item $MappingPath "mapping-$VersionName-$VersionCode.txt" -Force
    Write-Host "  [OK] mapping.txt copie -> mapping-$VersionName-$VersionCode.txt" -ForegroundColor Green
} else {
    Write-Host "  [INFO] mapping.txt pas encore genere (il apparait apres le build release)." -ForegroundColor DarkGray
}
Write-Host ""
