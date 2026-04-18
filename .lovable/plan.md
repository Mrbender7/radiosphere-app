
## Plan : Sauvegarde directe dans Documents/RadioSphere

### Constat
Le code actuel (`handleExportRecording` dans `FullScreenPlayer.tsx`) utilise déjà `Filesystem.writeFile` + `Share.share`, **mais** avec `Directory.Cache` → fichier non persistant, invisible dans l'app Files. C'est ce qui donne l'impression que "ça partage seulement, ça n'enregistre pas".

### Modifications

**`src/components/FullScreenPlayer.tsx` — fonction `handleExportRecording`**

1. Remplacer `Directory.Cache` par `Directory.Documents`.
2. Préfixer le `path` par `RadioSphere/` (sous-dossier dédié, plus pro).
3. Ajouter `recursive: true` pour créer le dossier au premier enregistrement.
4. Extraire `blobToBase64` en helper local (Promise wrapper autour de `FileReader`) pour clarifier le code.
5. Enrichir l'appel `Share.share` avec :
   - `title: "Mon Enregistrement RadioSphere"` (traduit)
   - `text` court traduit ("Écoutez cet extrait radio…")
   - `dialogTitle` traduit ("Enregistrer ou partager l'extrait")
6. Après succès : afficher un toast `t("player.fileSaved")` indiquant **où** le fichier est enregistré (ex : "Enregistré dans Documents/RadioSphere/").
7. Conserver le fallback web (`<a download>`) inchangé pour navigateur desktop.

### Permissions Android
`Directory.Documents` sur Android = `/storage/emulated/0/Documents/` accessible sans permission supplémentaire avec Capacitor 8 (le plugin gère ça via le SAF interne pour ce répertoire public). **Pas de modif AndroidManifest** nécessaire pour Documents.

### Traductions à ajouter (`src/i18n/translations.ts`)
3 nouvelles clés × 9 langues :
- `player.recordingShareTitle` → "Mon Enregistrement RadioSphere"
- `player.recordingShareText` → "Écoutez cet extrait radio enregistré avec RadioSphere.be"
- `player.recordingShareDialog` → "Enregistrer ou partager l'extrait"
- Mettre à jour `player.fileSaved` pour mentionner le chemin (ex : "Fichier enregistré dans Documents/RadioSphere/").

### Test automatique
Ajouter `console.log("[Export] Saved URI:", saved.uri)` après l'écriture pour vérification dans les logs runtime ; tester en preview web le fallback `<a download>` (le path natif n'est testable que sur APK réel — je le signalerai).

### Fichiers touchés
- `src/components/FullScreenPlayer.tsx` (export logic)
- `src/i18n/translations.ts` (4 clés × 9 langues)

### Hors-scope
- Pas de modif `StreamBufferContext.tsx` (déjà OK — il retourne juste `{ blob, fileName }`).
- Pas de modif PowerShell (changements 100% web).
- Pas de modif `SettingsPage.tsx` (export favoris CSV reste en `Directory.Cache`, c'est OK pour un partage one-shot).
