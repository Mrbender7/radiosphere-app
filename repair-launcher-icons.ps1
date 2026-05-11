# repair-launcher-icons.ps1
# -----------------------------------------------------------------------------
# A lancer APRES Image Asset Studio (Android Studio) et AVANT le build Gradle.
#
# Etape 1 : corrige la collision de noms entre :
#   - res/values/ic_launcher_background.xml   (color)
#   - res/drawable/ic_launcher_background.xml (vector)
# en fusionnant la couleur dans res/values/colors.xml puis en supprimant le
# fichier values/ic_launcher_background.xml. C'est la VRAIE cause racine du
# 'parseReleaseLocalResources FAILED' en mode Release.
#
# Etape 2 (filet de securite) : retire les declarations <?xml ?> en doublon
# que certaines versions d'Android Studio laissent dans les vector drawables
# generes a partir de SVG.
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
Write-Host ">>> Repair Launcher Icons" -ForegroundColor Cyan
Write-Host "    Etape 1 : collision values/drawable" -ForegroundColor Cyan
Write-Host "    Etape 2 : declarations <?xml ?> en doublon" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""

# -----------------------------------------------------------------------------
# 0. Determination du dossier projet
# -----------------------------------------------------------------------------
if ([string]::IsNullOrWhiteSpace($ProjectFolder)) {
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

$ResValues   = Join-Path $ProjectFolder "android/app/src/main/res/values"
$ResDrawable = Join-Path $ProjectFolder "android/app/src/main/res/drawable"
$ResMipmap26 = Join-Path $ProjectFolder "android/app/src/main/res/mipmap-anydpi-v26"

# -----------------------------------------------------------------------------
# Etape 1 : fusion values/ic_launcher_background.xml -> values/colors.xml
# -----------------------------------------------------------------------------
Write-Host ""
Write-Host "--- Etape 1 : collision values/drawable ---" -ForegroundColor Cyan

$Step1Merged = 0
$Step1Clean  = 0

$BgValuesFile = Join-Path $ResValues "ic_launcher_background.xml"
$ColorsFile   = Join-Path $ResValues "colors.xml"

if (Test-Path $BgValuesFile) {
    Write-Host "  [DETECTE] values/ic_launcher_background.xml (collision avec drawable/)" -ForegroundColor Yellow

    # Lire la valeur de couleur
    $BgContent = [System.IO.File]::ReadAllText((Resolve-Path $BgValuesFile))
    $ColorMatch = [regex]::Match($BgContent, '<color\s+name\s*=\s*"ic_launcher_background"\s*>\s*([^<]+?)\s*</color>')

    if (-not $ColorMatch.Success) {
        Write-Host "  [WARN]    Pas de <color name='ic_launcher_background'> trouve, valeur par defaut #FFFFFF utilisee." -ForegroundColor Yellow
        $ColorValue = "#FFFFFF"
    } else {
        $ColorValue = $ColorMatch.Groups[1].Value.Trim()
        Write-Host "          Couleur extraite : $ColorValue" -ForegroundColor DarkGray
    }

    # Charger ou creer colors.xml
    if (Test-Path $ColorsFile) {
        $ColorsContent = [System.IO.File]::ReadAllText((Resolve-Path $ColorsFile))
    } else {
        Write-Host "          colors.xml absent, creation." -ForegroundColor DarkGray
        $ColorsContent = "<?xml version=`"1.0`" encoding=`"utf-8`"?>`r`n<resources>`r`n</resources>`r`n"
    }

    $NewLine = "    <color name=`"ic_launcher_background`">$ColorValue</color>"
    $ExistingPattern = '(?m)^\s*<color\s+name\s*=\s*"ic_launcher_background"\s*>[^<]*</color>\s*\r?\n?'

    if ([regex]::IsMatch($ColorsContent, $ExistingPattern)) {
        # Remplacer l'entree existante
        $ColorsContent = [regex]::Replace($ColorsContent, $ExistingPattern, "$NewLine`r`n")
        Write-Host "          Entree existante mise a jour dans colors.xml" -ForegroundColor DarkGray
    } else {
        # Inserer avant </resources>
        if ($ColorsContent -match '</resources>') {
            $ColorsContent = $ColorsContent -replace '</resources>', "$NewLine`r`n</resources>"
        } else {
            # colors.xml malforme : on reconstruit
            $ColorsContent = "<?xml version=`"1.0`" encoding=`"utf-8`"?>`r`n<resources>`r`n$NewLine`r`n</resources>`r`n"
        }
        Write-Host "          Entree ajoutee dans colors.xml" -ForegroundColor DarkGray
    }

    [System.IO.File]::WriteAllText((Resolve-Path $ColorsFile -ErrorAction SilentlyContinue) ?? $ColorsFile, $ColorsContent, $UTF8NoBOM)
    # PS5 ne supporte pas l'operateur ?? donc on refait proprement :
    if (Test-Path $ColorsFile) {
        [System.IO.File]::WriteAllText((Resolve-Path $ColorsFile).Path, $ColorsContent, $UTF8NoBOM)
    } else {
        [System.IO.File]::WriteAllText($ColorsFile, $ColorsContent, $UTF8NoBOM)
    }

    # Supprimer le fichier en collision
    Remove-Item -LiteralPath $BgValuesFile -Force
    Write-Host "  [MERGE]   Fusionne dans colors.xml et values/ic_launcher_background.xml supprime." -ForegroundColor Green
    $Step1Merged++
} else {
    Write-Host "  [OK]      Pas de fichier values/ic_launcher_background.xml (rien a fusionner)." -ForegroundColor Green
    $Step1Clean++
}

# -----------------------------------------------------------------------------
# Etape 2 : retrait des <?xml ?> en doublon
# -----------------------------------------------------------------------------
Write-Host ""
Write-Host "--- Etape 2 : declarations <?xml ?> en doublon ---" -ForegroundColor Cyan

$Files = @(
    (Join-Path $ResMipmap26 "ic_launcher.xml"),
    (Join-Path $ResMipmap26 "ic_launcher_round.xml"),
    (Join-Path $ResDrawable "ic_launcher_background.xml")
)

$Step2Repaired = 0
$Step2Clean    = 0
$Step2Missing  = 0

foreach ($File in $Files) {
    $ShortName = Split-Path $File -Leaf

    if (!(Test-Path $File)) {
        Write-Host "  [SKIP]    $ShortName (introuvable)" -ForegroundColor DarkGray
        $Step2Missing++
        continue
    }

    $Content = [System.IO.File]::ReadAllText((Resolve-Path $File))
    $XmlDecls = [regex]::Matches($Content, '<\?xml[^?]*\?>')

    if ($XmlDecls.Count -le 1) {
        Write-Host "  [OK]      $ShortName (1 seule declaration <?xml)" -ForegroundColor Green
        $Step2Clean++
        continue
    }

    Write-Host "  [FIX]     $ShortName ($($XmlDecls.Count) declarations <?xml detectees)" -ForegroundColor Yellow

    # Garder la premiere, supprimer les suivantes (parcours arriere pour les indices)
    for ($i = $XmlDecls.Count - 1; $i -ge 1; $i--) {
        $m = $XmlDecls[$i]
        $Content = $Content.Remove($m.Index, $m.Length)
    }

    # Si la 1ere declaration n'est pas en debut de fichier, la replacer en tete
    $FirstDecl = [regex]::Match($Content, '<\?xml[^?]*\?>')
    if ($FirstDecl.Success -and $FirstDecl.Index -gt 0) {
        $DeclText = $FirstDecl.Value
        $Content = $Content.Remove($FirstDecl.Index, $FirstDecl.Length)
        $Content = $DeclText + "`r`n" + $Content.TrimStart()
    }

    # Compresser les lignes vides multiples
    $Content = [regex]::Replace($Content, "(\r?\n){3,}", "`r`n`r`n")

    [System.IO.File]::WriteAllText((Resolve-Path $File).Path, $Content, $UTF8NoBOM)
    Write-Host "            --> Repare et reecrit en UTF-8 sans BOM" -ForegroundColor DarkGray
    $Step2Repaired++
}

# -----------------------------------------------------------------------------
# Bilan final
# -----------------------------------------------------------------------------
Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ">>> Bilan :" -ForegroundColor Cyan
Write-Host "    Etape 1 (collision values/drawable) : $Step1Merged fusionne(s), $Step1Clean deja propre(s)" -ForegroundColor Cyan
Write-Host "    Etape 2 (declarations <?xml doublons) : $Step2Repaired repare(s), $Step2Clean deja propre(s), $Step2Missing manquant(s)" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

if (($Step1Merged + $Step2Repaired) -gt 0) {
    Write-Host ""
    Write-Host "  Tu peux relancer le build Gradle (Build > Clean Project puis Build > Generate Signed Bundle)." -ForegroundColor Green
} else {
    Write-Host ""
    Write-Host "  Rien a faire, tout est deja propre." -ForegroundColor Green
}
Write-Host ""
