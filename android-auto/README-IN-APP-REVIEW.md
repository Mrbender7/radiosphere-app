# RadioSphere — Google Play In-App Review Setup

> ⚠️ **Important (v1.3.3+)**: depuis `com.google.android.play:review:2.x`, la classe `Task` provient de **Google Play Services Tasks**.
> Utiliser `import com.google.android.gms.tasks.Task;` (et **PAS** l'ancien `com.google.android.play.core.tasks.Task`, qui n'existe plus → erreur "package does not exist").

Ce plugin Capacitor (`InAppReviewPlugin`) déclenche le flow officiel **Google Play In-App Review** depuis l'app, sans quitter RadioSphere.

## 1. Dépendance Gradle

Dans `android/app/build.gradle`, ajoutez :

```gradle
dependencies {
    implementation 'com.google.android.play:review:2.0.1'
}
```

## 2. Copier le plugin natif

```
android-auto/InAppReviewPlugin.java
  → android/app/src/main/java/com/fhm/radiosphere/InAppReviewPlugin.java
```

## 3. Enregistrer le plugin

Dans `android/app/src/main/java/com/fhm/radiosphere/MainActivity.java`, dans `onCreate` :

```java
registerPlugin(InAppReviewPlugin.class);
```

(à côté des autres `registerPlugin` existants — `RadioAutoPlugin`, `CastPlugin`, `BillingPlugin`).

## 4. Test

⚠️ Le flow **In-App Review** ne fonctionne que :
- Sur un **build signé** (release ou debug avec keystore Play),
- Installé via **Google Play** (interne, fermé, ouvert ou production).

En dev local (APK direct, web preview), `requestReview()` rejettera et le code TS bascule
automatiquement sur le deep link `market://details?id=com.fhm.radiosphere`.

## 5. Quotas

Google **throttle** l'affichage de la modale de notation : elle peut ne pas apparaître,
même sur un build valide. C'est un comportement officiel et documenté. Aucun callback
ne permet de savoir si l'utilisateur a réellement noté.
