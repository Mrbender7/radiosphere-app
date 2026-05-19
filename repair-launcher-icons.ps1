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
# Etape 2 (filet de securite) : retire les declarations <?xml ?> internes,
# meme quand il n'y en a qu'une seule au milieu d'un vector drawable genere.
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
Write-Host "    Etape 2 : declarations <?xml ?> internes/invalides" -ForegroundColor Cyan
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

$ProjectFolder = (Resolve-Path -LiteralPath $ProjectFolder).Path
Write-Host ">>> Projet cible : $ProjectFolder" -ForegroundColor Yellow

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
# Etape 2 : retrait des <?xml ?> internes/invalides
# -----------------------------------------------------------------------------
Write-Host ""
Write-Host "--- Etape 2 : declarations <?xml ?> internes/invalides ---" -ForegroundColor Cyan

$ResRoot = Join-Path $ProjectFolder "android/app/src/main/res"
if (!(Test-Path $ResRoot)) {
    Write-Host "ERREUR: Dossier res introuvable : $ResRoot" -ForegroundColor Red
    exit 1
}
$Files = Get-ChildItem -LiteralPath $ResRoot -Recurse -File -Filter "*.xml"

$Step2Repaired = 0
$Step2Clean    = 0
$Step2Missing  = 0

foreach ($File in $Files) {
    $ShortName = $File.FullName.Substring((Resolve-Path $ResRoot).Path.Length + 1)

    if (!(Test-Path $File.FullName)) {
        Write-Host "  [SKIP]    $ShortName (introuvable)" -ForegroundColor DarkGray
        $Step2Missing++
        continue
    }

    $Content = [System.IO.File]::ReadAllText($File.FullName)
    $TrimmedContent = $Content.TrimStart([char]0xFEFF, [char]0x200B, [char]0x00A0, [char]0x20, [char]0x09, [char]0x0D, [char]0x0A)
    $XmlDecls = [regex]::Matches($TrimmedContent, '<\?xml[^?]*\?>')
    $HasInvalidXmlDecl = ($XmlDecls.Count -gt 1) -or (($XmlDecls.Count -eq 1) -and ($XmlDecls[0].Index -ne 0))

    if (-not $HasInvalidXmlDecl) {
        Write-Host "  [OK]      $ShortName" -ForegroundColor Green
        $Step2Clean++
        continue
    }

    Write-Host "  [FIX]     $ShortName ($($XmlDecls.Count) declaration(s) <?xml, position invalide=$HasInvalidXmlDecl)" -ForegroundColor Yellow

    $DeclText = '<?xml version="1.0" encoding="utf-8"?>'
    if ($XmlDecls.Count -gt 0) { $DeclText = $XmlDecls[0].Value }
    $Content = [regex]::Replace($TrimmedContent, '<\?xml[^?]*\?>', '')
    $Content = $DeclText + "`r`n" + $Content.TrimStart([char]0xFEFF, [char]0x200B, [char]0x00A0, [char]0x20, [char]0x09, [char]0x0D, [char]0x0A)

    # Compresser les lignes vides multiples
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
    Write-Host "  [ERREUR]  XML res encore invalide(s) apres reparation :" -ForegroundColor Red
    $RemainingInvalid | Sort-Object -Unique | ForEach-Object { Write-Host "            $_" -ForegroundColor Red }
    exit 1
}

# -----------------------------------------------------------------------------
# Bilan final
# -----------------------------------------------------------------------------
Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ">>> Bilan :" -ForegroundColor Cyan
Write-Host "    Etape 1 (collision values/drawable) : $Step1Merged fusionne(s), $Step1Clean deja propre(s)" -ForegroundColor Cyan
Write-Host "    Etape 2 (declarations <?xml invalides) : $Step2Repaired repare(s), $Step2Clean deja propre(s), $Step2Missing manquant(s)" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

if (($Step1Merged + $Step2Repaired) -gt 0) {
    Write-Host ""
    Write-Host "  Tu peux relancer le build Gradle (Build > Clean Project puis Build > Generate Signed Bundle)." -ForegroundColor Green
} else {
    Write-Host ""
    Write-Host "  Rien a faire, tout est deja propre." -ForegroundColor Green
}
Write-Host ""
