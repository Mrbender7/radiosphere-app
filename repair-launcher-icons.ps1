# repair-launcher-icons.ps1
# -----------------------------------------------------------------------------
# A lancer APRES Image Asset Studio (Android Studio) et AVANT le build Gradle.
# Repare les XML d'icones adaptatives quand AS y laisse une declaration <?xml ?>
# parasite (cause typique : SVG source dont le preambule est conserve a tort).
#
# Usage :
#   .\repair-launcher-icons.ps1                                  # auto-detect
#   .\repair-launcher-icons.ps1 "radiosphere-1.4.0 (version 18)" # dossier explicite
# -----------------------------------------------------------------------------

param(
    [string]$ProjectFolder = ""
)

$ErrorActionPreference = "Stop"
$UTF8NoBOM = New-Object System.Text.UTF8Encoding($False)

Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ">>> Repair Launcher Icons (anti ParseError ligne 16)" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""

# 1. Determination du dossier projet
if ([string]::IsNullOrWhiteSpace($ProjectFolder)) {
    # Auto-detect : cherche un dossier 'radiosphere-*' dans le repertoire courant
    $Candidates = Get-ChildItem -Directory -Filter "radiosphere-*" | Sort-Object LastWriteTime -Descending
    if ($Candidates.Count -eq 0) {
        Write-Host "ERREUR: Aucun dossier 'radiosphere-*' trouve dans le repertoire courant." -ForegroundColor Red
        Write-Host "        Lance le script depuis le dossier parent, ou passe le nom en argument." -ForegroundColor Yellow
        exit 1
    }
    $ProjectFolder = $Candidates[0].Name
    Write-Host ">>> Auto-detect : $ProjectFolder" -ForegroundColor DarkGray
}

if (!(Test-Path $ProjectFolder)) {
    Write-Host "ERREUR: Dossier introuvable : $ProjectFolder" -ForegroundColor Red
    exit 1
}

# 2. Liste des fichiers cibles
$Files = @(
    "$ProjectFolder/android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml",
    "$ProjectFolder/android/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml",
    "$ProjectFolder/android/app/src/main/res/drawable/ic_launcher_background.xml"
)

$RepairedCount = 0
$CleanCount = 0
$MissingCount = 0

foreach ($File in $Files) {
    $ShortName = Split-Path $File -Leaf

    if (!(Test-Path $File)) {
        Write-Host "  [SKIP]  $ShortName (introuvable)" -ForegroundColor DarkGray
        $MissingCount++
        continue
    }

    $Content = [System.IO.File]::ReadAllText((Resolve-Path $File))
    $XmlDecls = [regex]::Matches($Content, '<\?xml[^?]*\?>')

    if ($XmlDecls.Count -le 1) {
        Write-Host "  [OK]    $ShortName (1 seule declaration <?xml)" -ForegroundColor Green
        $CleanCount++
        continue
    }

    Write-Host "  [FIX]   $ShortName ($($XmlDecls.Count) declarations <?xml detectees)" -ForegroundColor Yellow

    # Garder uniquement la premiere declaration : on supprime les suivantes
    # en parcourant a l'envers pour ne pas decaler les indices.
    for ($i = $XmlDecls.Count - 1; $i -ge 1; $i--) {
        $m = $XmlDecls[$i]
        $Content = $Content.Remove($m.Index, $m.Length)
    }

    # Nettoyage : si la 1ere declaration n'est pas en debut de fichier, on la
    # remet en tete (rare mais possible si BOM ou whitespace en amont).
    $FirstDecl = [regex]::Match($Content, '<\?xml[^?]*\?>')
    if ($FirstDecl.Success -and $FirstDecl.Index -gt 0) {
        $DeclText = $FirstDecl.Value
        $Content = $Content.Remove($FirstDecl.Index, $FirstDecl.Length)
        $Content = $DeclText + "`r`n" + $Content.TrimStart()
    }

    # Compresser les lignes vides multiples (>= 3 sauts -> 2)
    $Content = [regex]::Replace($Content, "(\r?\n){3,}", "`r`n`r`n")

    # Ecriture UTF-8 sans BOM
    $AbsPath = (Resolve-Path $File).Path
    [System.IO.File]::WriteAllText($AbsPath, $Content, $UTF8NoBOM)

    Write-Host "          --> Repare et reecrit en UTF-8 sans BOM" -ForegroundColor DarkGray
    $RepairedCount++
}

Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ">>> Bilan : $RepairedCount repare(s), $CleanCount deja propre(s), $MissingCount manquant(s)" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

if ($RepairedCount -gt 0) {
    Write-Host ""
    Write-Host "  Tu peux relancer le build Gradle (Build > Generate Signed Bundle)." -ForegroundColor Green
} elseif ($CleanCount -gt 0) {
    Write-Host ""
    Write-Host "  Rien a faire, les XML d'icones sont deja propres." -ForegroundColor Green
}
Write-Host ""
