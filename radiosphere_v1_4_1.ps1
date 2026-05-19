# radiosphere_v1_4_1.ps1
# v1.4.1 -- HOTFIX Android Auto: dual-engine (WebView <-> ExoPlayer), focus audio, Next/Prev volant
# Notes v1.4.1:
#   - Detection hote Android Auto (gearhead/carassistant) -> release du <audio> WebView a la connexion
#   - Audio focus: ducking au lieu de pause sur LOSS_TRANSIENT quand AA connecte (fix "demarre puis coupe")
#   - Delegation native ACTION_PLAY_STATION (mirrorMode=false) pour eviter la guerre de focus
#   - File Next/Prev volant ancree sur la TOTALITE des favoris (et non plus seulement isAndroidAuto)
#   - Sync auto VersionName -> UpdateModal.tsx + public/version.json (3 sources de verite alignees)
# Notes cumulees v1.4.0: Android Auto + Widget + Cast + Billing + In-App Review (Google Play)
#
# USAGE :
#   .\radiosphere_v1_4_1.ps1                 -> Build complet (clone + sync + ouvre Android Studio)
#   .\radiosphere_v1_4_1.ps1 -RepairIcons    -> Apres Image Asset Studio : repare les icones Android. Ne re-clone PAS.
#   .\radiosphere_v1_4_1.ps1 -RepairIcons -RepairPath "E:\Projets\radiosphere-1.4.1 (version 19)"
# =====================================================================
# GOOGLE PLAY VERSION — Incrementer $VersionCode a chaque envoi sur le Play Store
# =====================================================================
param(
    [switch]$RepairIcons,
    [string]$RepairPath = ""
)

$VersionCode = 19
$VersionName = "1.4.1"
$RepoUrl = "https://github.com/Mrbender7/remix-of-radio-sphere"
$ProjectFolder = "radiosphere-1.4.1 (version 19)"
$UTF8NoBOM = New-Object System.Text.UTF8Encoding($False)

# ===================================================================
# Fonction reutilisable : reparation des icones apres Image Asset Studio
# ===================================================================
function Invoke-RepairLauncherIcons {
    param([string]$Folder)

    Write-Host ""
    Write-Host "============================================================" -ForegroundColor Cyan
    Write-Host ">>> Repair Launcher Icons" -ForegroundColor Cyan
    Write-Host "    Etape 1 : collision values/drawable" -ForegroundColor Cyan
    Write-Host "    Etape 2 : declarations <?xml ?> invalides dans res/*.xml" -ForegroundColor Cyan
    Write-Host "============================================================" -ForegroundColor Cyan

    if (!(Test-Path $Folder)) {
        Write-Host "ERREUR: Dossier projet introuvable : $Folder" -ForegroundColor Red
        throw "Dossier projet introuvable."
    }

    $Folder = (Resolve-Path -LiteralPath $Folder).Path
    Write-Host "    Projet cible : $Folder" -ForegroundColor Yellow

    $ResValues   = Join-Path $Folder "android/app/src/main/res/values"
    $ResDrawable = Join-Path $Folder "android/app/src/main/res/drawable"
    $ResMipmap26 = Join-Path $Folder "android/app/src/main/res/mipmap-anydpi-v26"

    # --- Etape 1 : fusion values/ic_launcher_background.xml -> values/colors.xml ---
    Write-Host ""
    Write-Host "--- Etape 1 : collision values/drawable ---" -ForegroundColor Cyan
    $Step1Merged = 0
    $Step1Clean  = 0

    $BgValuesFile = Join-Path $ResValues "ic_launcher_background.xml"
    $ColorsFile   = Join-Path $ResValues "colors.xml"

    if (Test-Path $BgValuesFile) {
        Write-Host "  [DETECTE] values/ic_launcher_background.xml (collision avec drawable/)" -ForegroundColor Yellow

        $BgContent = [System.IO.File]::ReadAllText((Resolve-Path $BgValuesFile))
        $ColorMatch = [regex]::Match($BgContent, '<color\s+name\s*=\s*"ic_launcher_background"\s*>\s*([^<]+?)\s*</color>')
        if (-not $ColorMatch.Success) {
            Write-Host "  [WARN]    Pas de <color name='ic_launcher_background'>, valeur par defaut #FFFFFF utilisee." -ForegroundColor Yellow
            $ColorValue = "#FFFFFF"
        } else {
            $ColorValue = $ColorMatch.Groups[1].Value.Trim()
            Write-Host "          Couleur extraite : $ColorValue" -ForegroundColor DarkGray
        }

        if (Test-Path $ColorsFile) {
            $ColorsContent = [System.IO.File]::ReadAllText((Resolve-Path $ColorsFile))
        } else {
            Write-Host "          colors.xml absent, creation." -ForegroundColor DarkGray
            $ColorsContent = "<?xml version=`"1.0`" encoding=`"utf-8`"?>`r`n<resources>`r`n</resources>`r`n"
        }

        $NewLine = "    <color name=`"ic_launcher_background`">$ColorValue</color>"
        $ExistingPattern = '(?m)^\s*<color\s+name\s*=\s*"ic_launcher_background"\s*>[^<]*</color>\s*\r?\n?'

        if ([regex]::IsMatch($ColorsContent, $ExistingPattern)) {
            $ColorsContent = [regex]::Replace($ColorsContent, $ExistingPattern, "$NewLine`r`n")
            Write-Host "          Entree existante mise a jour dans colors.xml" -ForegroundColor DarkGray
        } else {
            if ($ColorsContent -match '</resources>') {
                $ColorsContent = $ColorsContent -replace '</resources>', "$NewLine`r`n</resources>"
            } else {
                $ColorsContent = "<?xml version=`"1.0`" encoding=`"utf-8`"?>`r`n<resources>`r`n$NewLine`r`n</resources>`r`n"
            }
            Write-Host "          Entree ajoutee dans colors.xml" -ForegroundColor DarkGray
        }

        if (Test-Path $ColorsFile) {
            [System.IO.File]::WriteAllText((Resolve-Path $ColorsFile).Path, $ColorsContent, $UTF8NoBOM)
        } else {
            [System.IO.File]::WriteAllText($ColorsFile, $ColorsContent, $UTF8NoBOM)
        }

        Remove-Item -LiteralPath $BgValuesFile -Force
        Write-Host "  [MERGE]   Fusionne dans colors.xml et values/ic_launcher_background.xml supprime." -ForegroundColor Green
        $Step1Merged++
    } else {
        Write-Host "  [OK]      Pas de fichier values/ic_launcher_background.xml (rien a fusionner)." -ForegroundColor Green
        $Step1Clean++
    }

    if (!(Test-Path $ColorsFile)) {
        $ColorsContent = "<?xml version=`"1.0`" encoding=`"utf-8`"?>`r`n<resources>`r`n    <color name=`"ic_launcher_background`">#0A0A0A</color>`r`n</resources>`r`n"
        [System.IO.File]::WriteAllText($ColorsFile, $ColorsContent, $UTF8NoBOM)
        Write-Host "  [FIX]     colors.xml cree avec ic_launcher_background." -ForegroundColor Yellow
    } else {
        $ColorsContent = [System.IO.File]::ReadAllText((Resolve-Path $ColorsFile))
        if ($ColorsContent -notmatch '<color\s+name\s*=\s*"ic_launcher_background"\s*>') {
            $ColorsContent = $ColorsContent -replace '</resources>', "    <color name=`"ic_launcher_background`">#0A0A0A</color>`r`n</resources>"
            [System.IO.File]::WriteAllText((Resolve-Path $ColorsFile).Path, $ColorsContent, $UTF8NoBOM)
            Write-Host "  [FIX]     Couleur ic_launcher_background ajoutee dans colors.xml." -ForegroundColor Yellow
        }
    }

    # Recrit les XML launcher critiques en format Android valide. Cela neutralise les SVG/XML imbriques
    # qu'Image Asset Studio peut laisser dans ic_launcher*.xml et drawable/ic_launcher_background.xml.
    Write-Host "  [FIX]     Reecriture canonique des XML launcher critiques." -ForegroundColor Yellow
    if (!(Test-Path $ResMipmap26)) { New-Item -ItemType Directory -Force -Path $ResMipmap26 | Out-Null }
    if (!(Test-Path $ResDrawable)) { New-Item -ItemType Directory -Force -Path $ResDrawable | Out-Null }
    $AdaptiveIconXml = @"
<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
"@
    $LauncherBgXml = @"
<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="@color/ic_launcher_background" />
</shape>
"@
    [System.IO.File]::WriteAllText((Join-Path $ResMipmap26 "ic_launcher.xml"), $AdaptiveIconXml, $UTF8NoBOM)
    [System.IO.File]::WriteAllText((Join-Path $ResMipmap26 "ic_launcher_round.xml"), $AdaptiveIconXml, $UTF8NoBOM)
    [System.IO.File]::WriteAllText((Join-Path $ResDrawable "ic_launcher_background.xml"), $LauncherBgXml, $UTF8NoBOM)

    # --- Etape 2 : retrait des <?xml ?> invalides ---
    Write-Host ""
    Write-Host "--- Etape 2 : declarations <?xml ?> invalides ---" -ForegroundColor Cyan
    $ResRoot = Join-Path $Folder "android/app/src/main/res"
    if (!(Test-Path $ResRoot)) {
        Write-Host "  [ERREUR]  Dossier res introuvable : $ResRoot" -ForegroundColor Red
        throw "Dossier res introuvable."
    }

    $Files = Get-ChildItem -LiteralPath $ResRoot -Recurse -File -Filter "*.xml"
    $Step2Repaired = 0; $Step2Clean = 0; $Step2Missing = 0

    foreach ($File in $Files) {
        $ShortName = $File.FullName.Substring((Resolve-Path $ResRoot).Path.Length + 1)
        if (!(Test-Path $File.FullName)) {
            Write-Host "  [SKIP]    $ShortName (introuvable)" -ForegroundColor DarkGray
            $Step2Missing++; continue
        }
        $Content = [System.IO.File]::ReadAllText($File.FullName)
        $TrimmedContent = $Content.TrimStart([char]0xFEFF, [char]0x200B, [char]0x00A0, [char]0x20, [char]0x09, [char]0x0D, [char]0x0A)
        $XmlDecls = [regex]::Matches($TrimmedContent, '<\?xml[^?]*\?>')
        $HasInvalidXmlDecl = ($XmlDecls.Count -gt 1) -or (($XmlDecls.Count -eq 1) -and ($XmlDecls[0].Index -ne 0))
        if (-not $HasInvalidXmlDecl) {
            Write-Host "  [OK]      $ShortName" -ForegroundColor Green
            $Step2Clean++; continue
        }

        Write-Host "  [FIX]     $ShortName ($($XmlDecls.Count) declaration(s) <?xml, position invalide=$HasInvalidXmlDecl)" -ForegroundColor Yellow
        $DeclText = '<?xml version="1.0" encoding="utf-8"?>'
        if ($XmlDecls.Count -gt 0) { $DeclText = $XmlDecls[0].Value }

        $Content = [regex]::Replace($TrimmedContent, '<\?xml[^?]*\?>', '')
        $Content = $DeclText + "`r`n" + $Content.TrimStart([char]0xFEFF, [char]0x200B, [char]0x00A0, [char]0x20, [char]0x09, [char]0x0D, [char]0x0A)
        $Content = [regex]::Replace($Content, "(\r?\n){3,}", "`r`n`r`n")
        [System.IO.File]::WriteAllText($File.FullName, $Content, $UTF8NoBOM)
        Write-Host "            --> Repare et reecrit en UTF-8 sans BOM" -ForegroundColor DarkGray
        $Step2Repaired++
    }

    $RemainingInvalid = @()
    foreach ($File in $Files) {
        $Content = [System.IO.File]::ReadAllText($File.FullName)
        $TrimmedContent = $Content.TrimStart([char]0xFEFF, [char]0x200B, [char]0x00A0, [char]0x20, [char]0x09, [char]0x0D, [char]0x0A)
        $XmlDecls = [regex]::Matches($TrimmedContent, '<\?xml[^?]*\?>')
        if (($XmlDecls.Count -gt 1) -or (($XmlDecls.Count -eq 1) -and ($XmlDecls[0].Index -ne 0))) { $RemainingInvalid += $File.FullName }
    }
    if ($RemainingInvalid.Count -gt 0) {
        Write-Host "  [ERREUR]  XML launcher/res encore invalide(s) apres reparation :" -ForegroundColor Red
        $RemainingInvalid | Sort-Object -Unique | ForEach-Object { Write-Host "            $_" -ForegroundColor Red }
        throw "RepairIcons incomplet : declarations <?xml invalides restantes."
    }

    Write-Host ""
    Write-Host "============================================================" -ForegroundColor Cyan
    Write-Host ">>> Bilan reparation icones :" -ForegroundColor Cyan
    Write-Host "    Etape 1 (collision values/drawable) : $Step1Merged fusionne(s), $Step1Clean deja propre(s)" -ForegroundColor Cyan
    Write-Host "    Etape 2 (declarations <?xml invalides) : $Step2Repaired repare(s), $Step2Clean deja propre(s), $Step2Missing manquant(s)" -ForegroundColor Cyan
    Write-Host "============================================================" -ForegroundColor Cyan
    if (($Step1Merged + $Step2Repaired) -gt 0) {
        Write-Host ""
        Write-Host "  Dans Android Studio : File > Sync Project, puis Build > Clean Project, puis Build > Generate Signed Bundle." -ForegroundColor Green
    } else {
        Write-Host ""
        Write-Host "  Rien a reparer, tout est deja propre." -ForegroundColor Green
    }
    Write-Host ""
}

# ===================================================================
# Mode REPARATION : si -RepairIcons, on ne re-clone PAS, on repare et on sort.
# ===================================================================
if ($RepairIcons) {
    Write-Host ">>> Mode REPARATION ICONES (post Image Asset Studio)" -ForegroundColor Cyan
    $RepairFolder = $ProjectFolder
    if (-not [string]::IsNullOrWhiteSpace($RepairPath)) {
        $RepairFolder = $RepairPath
        Write-Host "    Chemin force via -RepairPath." -ForegroundColor DarkGray
    } elseif (!(Test-Path $RepairFolder) -and (Test-Path "android/app/src/main/res")) {
        $RepairFolder = "."
        Write-Host "    Dossier projet detecte dans le repertoire courant." -ForegroundColor DarkGray
    }
    Invoke-RepairLauncherIcons -Folder $RepairFolder
    exit 0
}

# Note : Apres Image Asset Studio dans AS, relance ce script avec :
#   .\radiosphere_v1_4_1.ps1 -RepairIcons
# pour fusionner values/ic_launcher_background.xml dans colors.xml et nettoyer
# les declarations XML invalides avant le build Gradle.

Write-Host ">>> Lancement du Build v1.4.1 - Android Auto hotfix" -ForegroundColor Cyan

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
npm install --legacy-peer-deps
npm install @capacitor/core @capacitor/cli @capawesome-team/capacitor-android-foreground-service @capacitor/app @capacitor/browser @capacitor/local-notifications @capacitor/filesystem @capacitor/share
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

# --- RadioBrowserService.java (copie depuis android-auto/ pour rester en phase avec les correctifs) ---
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

# Note : Les icones (ic_launcher*) sont a generer manuellement via
# Android Studio > New > Image Asset apres ouverture du projet.

Write-Host ""
Write-Host ">>> Ouverture d'Android Studio..." -ForegroundColor Cyan
npx cap open android

Write-Host ""
Write-Host "============================================================" -ForegroundColor Green
Write-Host ">>> Script v1.4.0 Termine !" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host ""
