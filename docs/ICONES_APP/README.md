# ICONES_APP — Icônes validées de l'application

Ce dossier contient les icônes finales de RadioSphere.be, injectées
**automatiquement** par `radiosphere_v1_4_1.ps1` dans
`android/app/src/main/res/` juste avant l'ouverture d'Android Studio.

## Pourquoi ?

Image Asset Studio d'Android Studio génère régulièrement des fichiers XML
invalides (déclaration `<?xml ?>` précédée d'un bloc de licence, collision
`values/ic_launcher_background.xml` vs `drawable/ic_launcher_background.xml`,
etc.) qui font échouer le build Gradle en mode Release.

En stockant ici les icônes validées une bonne fois pour toutes, on évite
totalement Image Asset Studio et le workflow redevient un seul `.ps1`.

## Arborescence attendue

Reproduire **exactement** la structure de `android/app/src/main/res/`,
uniquement pour les fichiers d'icône :

```
docs/ICONES_APP/
├── drawable/
│   └── ic_launcher_background.xml   (vector, optionnel)
├── mipmap-anydpi-v26/
│   ├── ic_launcher.xml
│   └── ic_launcher_round.xml
├── mipmap-hdpi/
│   ├── ic_launcher.webp (ou .png)
│   ├── ic_launcher_round.webp
│   └── ic_launcher_foreground.webp
├── mipmap-mdpi/        (mêmes fichiers)
├── mipmap-xhdpi/       (mêmes fichiers)
├── mipmap-xxhdpi/      (mêmes fichiers)
├── mipmap-xxxhdpi/     (mêmes fichiers)
└── values/
    └── ic_launcher_background.xml   (couleur, optionnel — sinon mettre la
                                      couleur directement dans colors.xml)
```

## Règles importantes

1. **Pas de collision** : si `drawable/ic_launcher_background.xml` (vector)
   existe, NE PAS mettre `values/ic_launcher_background.xml` (color).
   Mettre la couleur dans `values/colors.xml` à la place.
2. **XML valide** : la déclaration `<?xml version="1.0" encoding="utf-8"?>`
   doit être la TOUTE première ligne du fichier (aucun commentaire avant).
3. **UTF-8 sans BOM** pour tous les fichiers XML.

## Mise à jour des icônes

1. Modifier les fichiers ici dans le repo GitHub.
2. Relancer `.\radiosphere_v1_4_1.ps1` — la copie est automatique.
