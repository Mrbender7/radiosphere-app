## Problème

Le fichier `android-auto/InAppReviewPlugin.java` importe `com.google.android.play.core.tasks.Task`, qui n'existe plus dans `com.google.android.play:review:2.0.1`. Depuis la v2, Google utilise les **Google Play Services Tasks** (`com.google.android.gms.tasks.Task`).

C'est la cause des 7 erreurs "Cannot resolve symbol" / "package does not exist" dans Android Studio, et donc de l'échec du build AAB.

## Correction

### 1. `android-auto/InAppReviewPlugin.java`

Remplacer l'import :
```java
// Avant
import com.google.android.play.core.tasks.Task;

// Après
import com.google.android.gms.tasks.Task;
```

Le reste du code (`addOnCompleteListener`, `isSuccessful()`, `getResult()`) reste identique — l'API des Tasks GMS est la même.

### 2. `android/app/src/main/java/com/fhm/radiosphere/InAppReviewPlugin.java`

Appliquer la même correction côté projet Android natif (le fichier copié manuellement par l'utilisateur), pour que le build AAB local compile.

### 3. Vérifier la dépendance Gradle

S'assurer que `android/app/build.gradle` contient bien :
```gradle
implementation 'com.google.android.play:review:2.0.1'
```

La dépendance `play-services-tasks` est transitive — pas besoin de l'ajouter explicitement.

### 4. Versioning

Bump patch → **v1.3.3** (VersionCode 15) :
- `public/version.json`
- `VERSIONS.md`
- `.lovable/changelog.md`
- Créer `radiosphere_v1_3_3.ps1` (et archiver `radiosphere_v1_3_2.ps1`)

### 5. Mise à jour de la doc

Mettre à jour `android-auto/README-IN-APP-REVIEW.md` pour mentionner le bon package d'import (`com.google.android.gms.tasks.Task`), pour éviter de reproduire le bug à l'avenir.

## Détail technique

| Symbole | Ancien package (≤ 1.x) | Nouveau package (≥ 2.x) |
|---|---|---|
| `Task<T>` | `com.google.android.play.core.tasks.Task` | `com.google.android.gms.tasks.Task` |
| `ReviewManager` | `com.google.android.play.core.review.ReviewManager` | inchangé |
| `ReviewInfo` | `com.google.android.play.core.review.ReviewInfo` | inchangé |
| `ReviewManagerFactory` | `com.google.android.play.core.review.ReviewManagerFactory` | inchangé |

Aucune autre logique ne change. Le build AAB devrait alors compiler proprement.
