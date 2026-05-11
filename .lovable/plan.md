## Diagnostic

Les scripts `radiosphere_v1_3_4.ps1` et `radiosphere_v1_4_0.ps1` sont **strictement identiques** (à part les versions). Le bug ne vient donc pas du PS1, mais d'un **bug connu d'Image Asset Studio** dans les versions récentes d'Android Studio (Hedgehog → Ladybug 2024+) :

Quand on lui donne un **SVG comme source** et qu'il convertit le SVG en `vector drawable` (notamment pour `ic_launcher_background.xml`), il arrive qu'AS conserve par erreur la déclaration `<?xml version="1.0"?>` du SVG source **à l'intérieur** du fichier généré, au lieu de la stripper. Résultat : le fichier contient deux `<?xml ...?>` — un en ligne 1 (légitime) et un autre en ligne 16 (parasite) → AAPT2 refuse de parser → `mergeReleaseResources FAILED`.

C'est pour ça que ça paraît aléatoire : ça ne se produit que lorsque Image Asset Studio régénère certains fichiers à partir de SVG. La 1.3.4 fonctionnait probablement par coïncidence (cache AS, version d'AS différente, ou source PNG au lieu de SVG ce jour-là).

## Solution proposée : script de réparation dédié

Ne pas toucher au PS1 principal (qui ne doit pas réécrire les icônes). À la place, créer un **petit script utilitaire à exécuter après Image Asset Studio**, avant le build Gradle.

### Nouveau fichier : `repair-launcher-icons.ps1`

Comportement :
1. Détecter automatiquement le dossier `radiosphere-1.4.0 (version 18)` (ou demander en argument).
2. Scanner les 3 fichiers cibles :
   - `android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml`
   - `android/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml`
   - `android/app/src/main/res/drawable/ic_launcher_background.xml`
3. Pour chacun :
   - Lire le contenu
   - Compter les déclarations `<?xml ...?>`
   - Si > 1 → **supprimer toutes les occurrences sauf la première** (regex sur les lignes 2+)
   - Réécrire en UTF-8 sans BOM
   - Logger en vert "OK", en jaune "REPARÉ", en gris "déjà propre"
4. Affichage final : "Tu peux relancer le build Gradle."

### Pourquoi cette approche

- **Non destructif** : ne touche qu'à la déclaration `<?xml` parasite ; le reste du vector drawable (paths, couleurs, foreground PNG refs) est conservé exactement comme Image Asset Studio l'a produit.
- **Indépendant du PS1 principal** : tu ne dois plus jamais re-clone tout le projet juste à cause d'une icône cassée.
- **Réutilisable** : tu pourras le lancer à chaque fois qu'Image Asset cause ce bug, sur n'importe quelle version future (1.4.1, 1.5.0…).
- **Sûr** : si les fichiers sont déjà propres, il ne fait rien.

### Workflow final pour toi

```text
1. .\radiosphere_v1_4_0.ps1        ← clone + build web + cap sync + ouvre AS
2. Dans Android Studio : Image Asset Studio (comme d'hab)
3. .\repair-launcher-icons.ps1     ← répare les XML si AS les a corrompus
4. Build > Generate Signed Bundle  ← passe sans erreur
```

### Détail technique du parsing

```powershell
$content = [System.IO.File]::ReadAllText($file)
$matches = [regex]::Matches($content, '<\?xml[^?]*\?>')
if ($matches.Count -gt 1) {
    # Garder le premier, supprimer les suivants
    for ($i = $matches.Count - 1; $i -ge 1; $i--) {
        $m = $matches[$i]
        $content = $content.Remove($m.Index, $m.Length)
    }
    # Nettoyer aussi les lignes vides résiduelles
    $content = $content -replace "(\r?\n){3,}", "`r`n`r`n"
    [System.IO.File]::WriteAllText($file, $content, $UTF8NoBOM)
}
```

## Ce qui ne sera PAS modifié

- `radiosphere_v1_4_0.ps1` (déjà propre, pas besoin d'y retoucher)
- Aucun fichier source du projet React/Capacitor
- Aucune logique Java native, aucune dépendance, aucun versionnage

Le seul ajout est le fichier `repair-launcher-icons.ps1` à la racine du repo.
