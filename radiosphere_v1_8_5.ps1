# radiosphere_v1_8_5.ps1
# v1.8.5 -- TimeBack Machine : rotation continue des bobines et correction des flashs
#   - Bobines animees en continu des la lecture, vitesse stable, arret sur place en pause.
#   - Lecteur plein ecran et video masques pendant TimeBack Machine (fin des flashs Android).
#   - Bienvenue et mise a jour : 1.8.5 (48).
# v1.8.4 -- TimeBack Machine : nouvelle cassette et statut grand public
#   - Cassette detaillee graphite/cuivre, etiquette et bobines dynamiques.
#   - Bandeau traduit en 16 langues, durees Standard/Premium respectees.
#   - Cassette WebP incluse localement dans Android. Bienvenue : 1.8.4 (47).
# v1.8.3 -- Nouvel artwork simplifie pour les stations sans logo
#   - Sphere recadree : app, TV, Android Auto, notifications, widget et Chromecast.
#   - Media Web inclus localement, URL publique conservee pour le recepteur Cast.
#   - Bienvenue : 1.8.3 (46).
# v1.8.2 -- Reprise fiable du widget Lecture apres fermeture de l app
#   - PendingIntent direct vers l activite, action retenue jusqu au montage du lecteur.
#   - Derniere station sauvegardee dans le pont natif, reprise a froid et pause a chaud.
#   - Favoris : A-Z ouvert par defaut, commandes Tout ouvrir / Tout fermer.
#   - Aucune nouvelle permission ni reveil automatique. Bienvenue : 1.8.2 (45).
# v1.8.1 -- Widgets Android Lecture et Reveil Premium
#   - Widget Lecture : etat et logo alimentes par RadioBrowserService, bouton actif a chaud,
#     ouverture et reprise de la derniere station quand l'app etait fermee, clic sur le fond.
#   - Nouveau widget Reveil : heure, jours, station, activation/desactivation native,
#     synchronisation Premium/langue/app, aucune nouvelle permission d'alarme.
#   - RadioWidgetProvider.java et AlarmWidgetProvider.java copies depuis android-auto/.
#   - Version bienvenue et mise a jour : 1.8.1 (44).
# v1.8.0 -- Clavier des favoris uniquement sur toucher du champ Collection
#   - Focus initial sur la fenetre hors TV ; navigation et clavier TV inchanges.
#   - Inclut le retrait du logo decoratif du menu TV.
#   - Version bienvenue et mise a jour : 1.8.1 (44).
# v1.7.9 -- Passerelle Podcast Sphere et position conservee dans les favoris
# Notes v1.7.9 :
#   - Favoris (trois points) et lecteur plein ecran : "Un replay / podcast existe pour cette station",
#     recherche iTunes a la demande (cache 7 jours), ouverture de Podcast Sphere ou de sa fiche Google Play
#     (RadioAutoPlugin.openPodcastSphere). Masque sur Google TV, absent d Android Auto. Aucune permission ajoutee.
#   - La liste des favoris ne remonte plus en haut a la fermeture de "Modifier le favori".
#   - La page de bienvenue affiche le numero de version courant.
# v1.7.8 -- Android Auto : reprise au demarrage de la voiture et commandes au volant
# Notes v1.7.8 (Android Auto uniquement ; telephone, Google TV, reveil et Chromecast inchanges) :
#   - "Lecture" demandee par la voiture charge vraiment la derniere station (plus de bouton
#     sur pause sans son) ; l'etat passe par "chargement" puis "lecture" quand le son sort.
#   - Rien ne demarre sans demande de la voiture ou de l'utilisateur (regle MA-1 conservee).
#   - Des que la voiture est connectee, lecture / pause / suivant / precedent sont traites
#     par le lecteur natif, app ouverte ou non (shouldForwardToJs, miroir de src/lib/carPlayback.ts).
#   - Suivant / precedent des le premier ecran : favorites cochees pour Android Auto, sinon recents.
#   - La station ecoutee sur le telephone est memorisee comme derniere station pour la voiture.
#   - Son refuse (appel en cours) ou flux mort : le bouton revient sur "lecture".
#   - Une station choisie sur le telephone pendant que la voiture est connectee sort par la voiture.
#   - Natif : RadioBrowserService.java et RadioAutoPlugin.java modifies (deja copies), aucun manifest.
#   - Journal : adb logcat -s RadioSphereAA (chaque decision forward/native).
#   - A TESTER en voiture ou avec le Desktop Head Unit : code natif non compile avant ce build.
# v1.7.7 -- Google TV : aucun message technique lors de l'ouverture du clavier
# Notes v1.7.7 (TV uniquement, telephone inchange) :
#   - Messages KB_CLOSED et erreurs de diagnostic retires de l'ecran.
#   - Ouverture/deverrouillage/reselection inchanges ; logs [TV-KB] conserves.
#   - Le premier demarrage du clavier peut depasser 1 seconde sans etre une erreur.
# v1.7.6 -- Localisation precise retiree (regle Google Play du 27/01/2027) + egaliseur eteint au lancement
# Notes v1.7.6 (telephone et TV) :
#   - ACCESS_FINE_LOCATION n'est plus declaree et est retiree du manifest fusionne (tools:node="remove").
#     Chromecast : NEARBY_WIFI_DEVICES seul sur Android 13+, ACCESS_COARSE_LOCATION (maxSdkVersion 32)
#     sur Android 12 et moins. CastPlugin.java modifie (deja copie par ce script).
#   - Egaliseur toujours eteint a l'ouverture de l'app, reglages de bandes conserves
#     (regle startupSettings dans src/lib/equalizerActivation.ts) : plus de message d'erreur au lancement.
#   - A TESTER : Chromecast sur un telephone Android 13+ (les appareils doivent toujours apparaitre).
# v1.7.5 -- Google TV : clavier de saisie fiabilise (test interne)
# Notes v1.7.5 (TV uniquement, telephone inchange) :
#   - Clavier habituel du televiseur (celui de la WebView), plus de fenetre de saisie Android :
#     une zone de texte reste en lecture seule tant que la telecommande ne fait que passer
#     dessus (le clavier ne surgit plus seul) ; OK la deverrouille et ouvre le clavier ;
#     valider ou quitter la zone la reverrouille. Regle : src/lib/tvTextEntry.ts (okAction).
#   - OK reconnu de deux facons : par la page (Enter, Select, codes 13 et 23) et par Android
#     (MainActivity.dispatchKeyEvent -> RadioAutoPlugin.onRemoteOk -> evenement "tvOk").
#     La touche n'est jamais consommee : la navigation reste identique.
#   - Le clavier n'est plus redemande a Android : le journal montrait que cette demande
#     (showKeyboard, retiree) refermait 10 a 40 ms plus tard le clavier ouvert par la WebView.
#   - Verification 1 s apres OK (RadioAutoPlugin.getKeyboardState) : diagnostic console uniquement
#     depuis la v1.7.7, aucun message a l'ecran. Journal : lignes [TV-KB] et RadioSphereTvKb.
#   - Natif : RadioAutoPlugin.java modifie (promptText et showKeyboard retires, deja copie) + patch MainActivity ;
#     aucun changement de manifest.
# v1.7.4 -- Animation carree du plein ecran (test interne)
# Video et image fixe incluses dans le build Android ; lecture/pause synchronisee.
# Correctif clavier TV de la 1.7.3 conserve.
# v1.7.3 -- Google TV : fenetre de saisie Android pour les zones de texte
# Notes v1.7.3 (TV uniquement, telephone inchange) :
#   - Saisie TV : OK sur une zone de texte ouvre une fenetre de saisie Android avec le clavier
#     du televiseur (RadioAutoPlugin.promptText) ; le texte valide est recopie dans le champ.
#     Le clavier de la WebView ne s'ouvrait pas sur le Peaq PGS4000 (showKeyboard retire).
#   - Natif : RadioAutoPlugin.java modifie (deja copie), aucun changement de manifest.
# v1.7.2 -- Google TV : clavier, coeur, mini-lecteur et categories a la telecommande
# Notes v1.7.2 (TV uniquement, telephone inchange) :
#   - Clavier TV : OK sur une zone de texte demande le clavier directement a Android
#     (RadioAutoPlugin.showKeyboard), la WebView ne l'ouvrait pas seule.
#   - Listes (recherche, favoris) : fleche droite = coeur / trois points de la station,
#     fleche gauche = retour sur la station, haut / bas = station voisine.
#   - Mini-lecteur : fleche droite en bout de ligne = mini-lecteur ; haut ou gauche = retour
#     a l'element d'origine.
#   - Accueil : les categories (Explorer par genre) sont selectionnables.
#   - Natif : une methode ajoutee dans RadioAutoPlugin.java, aucun changement de manifest.
# v1.7.1 -- Google TV : finitions apres le premier test sur televiseur
# Notes v1.7.1 (TV uniquement, telephone inchange) :
#   - Clavier TV : une zone de texte selectionnee reste clavier ferme ; OK ouvre le clavier.
#   - Mini-lecteur TV : plus de boutons lecture / favori / egaliseur ; OK ouvre le plein ecran.
#   - Surbrillance : cadre du mini-lecteur dessine vers l'interieur, marge de defilement
#     autour de l'element selectionne (plus de cadre coupe en bas d'ecran).
#   - Telecommande : le contenu de la page passe avant le mini-lecteur (bouton
#     "Plus de stations" atteignable quand une radio joue).
#   - Economiseur d'ecran : sur TV l'app ne garde plus l'ecran allume pendant la lecture.
#   - AUCUN changement natif ni de manifest par rapport a la 1.7.0.
# v1.7.0 -- Google TV / Android TV + correctif du titre court qui clignotait
# Notes v1.7.0:
#   - GOOGLE TV : le meme AAB s'installe sur telephone et sur television.
#       * Manifest : uses-feature leanback / touchscreen / location / gps / wifi /
#         bluetooth / microphone en required="false" (sinon Google Play masque l'app
#         sur les TV), categorie LEANBACK_LAUNCHER sur MainActivity,
#         android:banner="@drawable/tv_banner".
#       * Banniere : android-auto/res/drawable-xhdpi/tv_banner.png (320x180) copiee
#         dans res/drawable-xhdpi/.
#       * Detection : RadioAutoPlugin.getDeviceInfo() -> src/lib/tvMode.ts (classe "tv"
#         sur <html>). Tout le comportement TV depend de cet interrupteur ; sur
#         telephone rien ne change.
#       * AUCUNE nouvelle permission.
#       * Controle en console : lignes "[OK] TV : ..." a chaque etape.
#   - Correctif : titre de chanson court qui clignotait dans le lecteur plein ecran.
#   - RETOUR ARRIERE : radiosphere_v1_6_1.ps1 est intact et rebatit la version telephone
#     precedente (repere git f611aa1).
# v1.6.1 -- Titres defilants et en-tete des reglages
# Notes v1.6.1:
#   - Defilement des chansons longues dans les deux lecteurs (40 px/s).
#   - Radio Sphere sur une ligne dans les reglages ; sous-titre aligne aux cartes.
#   - Android Auto : titre nettoye transmis, animation geree par le vehicule.
#   - Verifier la synchronisation GitHub avant lancement (ce script clone le depot).
# Notes v1.6.0 (cumulatives):
#   - TITRE EN COURS + HISTORIQUE DES CHANSONS : voir le detail plus bas.
# Notes v1.5.6 (cumulatives) :
#   - Nom de l'application harmonise en "Radio Sphere" dans les 17 langues : titre de
#     l'ecran d'accueil, nom sous l'icone du telephone, page Premium, Android Auto,
#     partage, permissions, guide utilisateur, enregistreur, notifications, Chromecast
#     et titre de la page web. radiosphere.be ne reste que pour le site web et
#     l'adresse info@radiosphere.be.
#   - Detection de la langue de l'appareil centralisee (src/i18n/detectLanguage.ts) :
#     appliquee des le premier lancement, gere les variantes regionales (fr-CA, pt-PT,
#     zh-HK...) et retombe sur l'anglais si la langue n'est pas supportee.
#   - Notes cumulatives v1.5.5 : obscurcissement R8 reellement active + mapping.txt.
#   - REVEIL RADIO PREMIUM (v1.5.6) :
#       * 4 fichiers natifs copies depuis android-auto/ : AlarmPlugin.java,
#         AlarmReceiver.java, AlarmService.java, AlarmBootReceiver.java.
#       * Manifest : permissions SCHEDULE_EXACT_ALARM + RECEIVE_BOOT_COMPLETED,
#         service AlarmService (foregroundServiceType mediaPlayback), receivers
#         AlarmReceiver et AlarmBootReceiver.
#       * MainActivity : registerPlugin(AlarmPlugin.class).
#       * Volontairement PAS de USE_EXACT_ALARM ni USE_FULL_SCREEN_INTENT (reservees
#         par Google Play aux apps horloge/appel -> risque de refus).
#       * Controle en console : lignes "[OK] Reveil : ..." a chaque etape.
#   - TITRE EN COURS + HISTORIQUE DES CHANSONS (v1.6.0) :
#       * 2 fichiers natifs copies depuis android-auto/ : IcyMetadataReader.java
#         (lecture du titre envoye par la station) et SongTitleCleaner.java
#         (regle de nettoyage, miroir de src/lib/songTitle.ts).
#       * RadioBrowserService.java / RadioAutoPlugin.java mis a jour (deja copies) :
#         titre de la chanson dans la notification, l'ecran de verrouillage et
#         Android Auto ; evenement "nowPlaying" vers l'app.
#       * Aucune permission, aucun service ni plugin supplementaire.
#       * Controle en console : lignes "[OK] Titre : ..." .
# Notes v1.5.5:
#   - Correction du patch build.gradle : minifyEnabled / shrinkResources / proguardFiles
#     sont desormais reellement injectes dans le bloc release existant de Capacitor
#     (l'ancienne condition "notmatch buildTypes" ne s'appliquait jamais -> AAB non
#     obfusque, avertissement Google Play "Obscurcissement 1 %").
#   - proguard-rules.pro complet et regenere a chaque build (Capacitor, WebView/JS,
#     ExoPlayer/Media3, Cast, Billing, In-App Review, Gson, enums, Parcelable).
#   - Verification affichee en console de l'etat final de l'obscurcissement.
#   - Rappel de recuperation du mapping.txt pour la Play Console en fin de script.
# Notes cumulees v1.5.4:
#   - Pare-feu contenu renforce : ajout de 13 UUID Radio Browser specifiques (Yemen,
#     Indonesie) bloques chirurgicalement + mots-cles arabes (21 September, Al Jihad,
#     Al Manar, Al Aqsa). Regle nameByCountry pour "Sam FM" / "Samaa FM" (YE uniquement)
#     evitant les faux positifs UK / Inde.
#   - Purge du cache des decouvertes hebdomadaires et filetre final natif Android Auto.
#   - Script d'audit scripts/scan-radiobrowser.py pour verification periodique.
#   - Suite de tests portee a 85 cas (variantes + faux positifs + UUID).
# Notes cumulees v1.5.3:
#   - Theme premium "Obsidian Aurora" : fond auroral, surfaces en verre, bordures
#     lumineuses, animations fluides et splash screen de presentation.
#   - Cartes "Explorer par genre" retravaillees avec un effet gloss/brillance
#     en theme premium tout en conservant les degrades colores en theme standard.
#   - Egaliseur graphique 8 bandes (60 Hz - 12 kHz) reserve aux membres premium,
#     avec detection CORS automatique et rechargement du flux si necessaire.
#   - Teinte violette subtile sur le watermark d'accueil en theme premium.
#   - Toggle dans les reglages pour basculer entre theme standard et premium
#     (visible uniquement par les membres premium).
# Notes cumulees v1.5.2:
#   - Filtrage de contenu multi-scripts (terrorisme / extremisme violent).
# Notes cumulees v1.5.1:
#   - Chromecast : receiver personnalise RadioSphere reactive (App ID 65257ADB) cote web et natif.
# Notes cumulees v1.5.0:
#   - i18n : ajout de l'Ukrainien (uk), du Suedois (sv), du Turc (tr) et du Polonais (pl).
#     Total : 16 langues supportees.
#   - RAPPEL : creer les fiches Play Store en UK / SV / TR / PL avant publication.
# Notes cumulees v1.4.5: Feedback modales + UI Hiro.
# Notes cumulees v1.4.4: Fix cold boot Android Auto + queue Skip favoris.
# Notes cumulees v1.4.0: Android Auto + Widget + Cast + Billing + In-App Review.

#
# USAGE :
#   .\radiosphere_v1_7_7.ps1                 -> Build complet (clone + sync + injection icones + ouvre Android Studio)
#
# ICONES : place tes icones validees dans docs/ICONES_APP/ du repo GitHub
# (meme arborescence que android/app/src/main/res/ : mipmap-*, drawable, values, etc.).
# Le script les copie automatiquement avant l'ouverture d'Android Studio,
# ecrasant le contenu de android/app/src/main/res/. Plus besoin d'Image Asset Studio.
# =====================================================================
# GOOGLE PLAY VERSION — Incrementer $VersionCode a chaque envoi sur le Play Store
# =====================================================================


$VersionCode = 48
$VersionName = "1.8.5"
$CapacitorMajor = 8   # version majeure de Capacitor du projet (package.json)
$RepoUrl = "https://github.com/Mrbender7/radiosphere-app"
$ProjectFolder = "radiosphere-1.8.5 (version 48) - RadioSphere"
$UTF8NoBOM = New-Object System.Text.UTF8Encoding($False)


Write-Host ">>> Lancement du Build v1.8.5 (48) - TimeBack Machine : bobines et stabilite" -ForegroundColor Cyan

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
# Capacitor reste sur la version majeure du projet : sans numero, npm prend la derniere
# (Capacitor 9 depuis le 30/11/2026), incompatible avec @capacitor/core 8 -> pas de projet Gradle.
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
foreach ($MediaName in @("radio-listening-loop.webm", "radio-listening-poster.webp", "radio-sphere-transparent.png", "station-placeholder.webp", "timeback-cassette-shell.webp")) {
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

    # --- Sync WelcomePage version footer (Radio Sphere vX.Y.Z) ---
    $WelcomePagePath = "src/pages/WelcomePage.tsx"
    if (Test-Path $WelcomePagePath) {
        $WelcomeContent = Get-Content $WelcomePagePath -Raw -Encoding UTF8
        $NewWelcomeContent = $WelcomeContent -replace '((Radio Sphere|RadioSphere\.be) v)\d+\.\d+\.\d+', "`${1}$VersionName"
        if ($NewWelcomeContent -ne $WelcomeContent) {
            [System.IO.File]::WriteAllText((Resolve-Path $WelcomePagePath), $NewWelcomeContent, $UTF8NoBOM)
            Write-Host "    OK: WelcomePage footer = v$VersionName" -ForegroundColor Green
        } else {
            Write-Host "    INFO: WelcomePage footer deja a jour" -ForegroundColor DarkYellow
        }
    } else {
        Write-Host "    WARN: $WelcomePagePath introuvable" -ForegroundColor Red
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

    # --- ProGuard / R8 : activation REELLE (fix v1.5.5) ---
    # BUG v1.5.4 : la condition etait "if ($GradleContent -notmatch 'buildTypes')".
    # Capacitor genere deja un bloc buildTypes { release { ... } } SANS minifyEnabled,
    # donc rien n'etait injecte et l'AAB sortait non obfusque (Google Play : 1 %).
    Write-Host ">>> Gradle: Activation R8 + ProGuard (obscurcissement + mapping.txt)..." -ForegroundColor Yellow

    $ProguardLine = "proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'"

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

# --- Reveil radio Premium : 4 fichiers natifs (copie depuis android-auto/) ---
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
Write-Host ">>> Script v1.8.5 Termine !" -ForegroundColor Green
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
Write-Host "  A. TELEPHONE D'ABORD (nouvelle animation du plein ecran) :"
Write-Host "     lecture, mini lecteur, plein ecran, Chromecast, Android Auto, reveil, achat Premium,"
Write-Host "     barre du bas, touche Retour. Titre court : plus de clignotement en plein ecran."
Write-Host "  B. EMULATEUR GOOGLE TV (Android Studio > Device Manager > TV > Google TV 1080p) :"
Write-Host "     1. La banniere Radio Sphere apparait sur l'ecran d'accueil de la TV."
Write-Host "     2. Menu vertical a gauche, pas de barre du bas, halo bleu-violet sur la selection."
Write-Host "     3. Tout parcourir aux fleches + OK : Accueil, Recherche (clavier TV), Favoris, Reglages."
Write-Host "     4. Lecteur plein ecran en paysage ; TimeBack, egaliseur, historique ; Retour ferme chaque fenetre."
Write-Host "     5. Retour sur l'accueil : fenetre de confirmation de sortie."
Write-Host "     6. Absents sur TV : Chromecast, reveil, import/export, partage, Android Auto."
Write-Host "     (Les titres de chansons ne s'affichent pas dans l'emulateur : c'est normal.)"
Write-Host "  C. VRAIE TV / BOITIER GOOGLE TV : son, titres en direct, touche Lecture/Pause de la"
Write-Host "     telecommande, retour a l'ecran d'accueil TV pendant la lecture, achat Premium, veille."
Write-Host "     v1.7.1 : clavier ferme tant qu'on n'appuie pas sur OK dans une zone de texte,"
Write-Host "     economiseur d'ecran de la TV qui demarre pendant la lecture (le son doit continuer),"
Write-Host "     bouton Plus de stations atteignable avec le mini-lecteur affiche."
Write-Host "     v1.7.3 : OK sur une zone de texte ouvre une fenetre de saisie avec le clavier de la TV ;"
Write-Host "     valider recopie le texte dans le champ, Retour ferme sans rien changer."
Write-Host "     v1.7.2 : fleche droite sur une station"
Write-Host "     = coeur (puis trois points en favoris), encore a droite = mini-lecteur, haut ou gauche"
Write-Host "     = retour ; categories de l'accueil selectionnables."
Write-Host "     v1.7.4 : animation carree ; pause fige l'image, lecture reprend."
Write-Host "     v1.7.5 (Peaq PGS4000) : OK sur la recherche, le filtre genre et les champs des favoris"
Write-Host "     ouvre le clavier du televiseur ; aucun message technique depuis la v1.7.7."
Write-Host "     v1.7.6 : Chromecast sur un telephone Android 13+ (les appareils doivent apparaitre sans"
Write-Host "     autorisation de localisation) ; egaliseur eteint a chaque ouverture, bandes conservees ;"
Write-Host "     dans Play Console, l'AAB ne doit plus lister la localisation precise."
Write-Host "     v1.7.7 : premiere ouverture du clavier sans message technique, meme si elle prend plus de 1 s."
Write-Host "     v1.7.9 : trois points d'un favori (ex. France Inter) -> encart replay / podcast ; le bouton ouvre"
Write-Host "     Podcast Sphere ou sa fiche Google Play ; la liste des favoris ne remonte plus en haut."
Write-Host "     v1.7.8 (voiture ou Desktop Head Unit) : au demarrage, lecture lance la derniere station ;"
Write-Host "     pause puis lecture fonctionnent ; suivant/precedent au volant des le premier ecran ;"
Write-Host "     en cas de souci : adb logcat -s RadioSphereAA."
Write-Host "  D. PLAY CONSOLE : Configuration avancee > Facteurs de forme > ajouter Android TV,"
Write-Host "     banniere TV 1280x720 + capture 1920x1080, test interne d'abord."
Write-Host ""
$MappingPath = "android/app/build/outputs/mapping/release/mapping.txt"
if (Test-Path $MappingPath) {
    Copy-Item $MappingPath "mapping-$VersionName-$VersionCode.txt" -Force
    Write-Host "  [OK] mapping.txt copie -> mapping-$VersionName-$VersionCode.txt" -ForegroundColor Green
} else {
    Write-Host "  [INFO] mapping.txt pas encore genere (il apparait apres le build release)." -ForegroundColor DarkGray
}
Write-Host ""
