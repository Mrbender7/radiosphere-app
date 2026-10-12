# Sauvegarde des favoris sur Google Drive (dossier applicatif masqué)

## Objectif
Permettre à l'utilisateur (Android uniquement) de sauvegarder et restaurer ses favoris, collections et marquages Android Auto dans son propre Google Drive, sans aucun serveur. Le fichier est rangé dans le dossier caché réservé à l'app : l'utilisateur ne le voit pas dans Drive et l'app n'a accès à rien d'autre.

## Ce que verra l'utilisateur
Dans Réglages, une nouvelle carte « Sauvegarde Google Drive » :
- Bouton « Se connecter avec Google » (facultatif, l'app reste utilisable sans).
- Une fois connecté : adresse du compte, date de la dernière sauvegarde, boutons « Sauvegarder maintenant », « Restaurer », « Se déconnecter ».
- Sauvegarde automatique discrète quelques secondes après chaque modification des favoris (si connecté).
- Au premier lancement après réinstallation et connexion : proposition « Une sauvegarde a été trouvée — restaurer ? » avec choix Fusionner / Remplacer.
- Sur Windows/Linux et en version web : carte masquée (l'import/export CSV reste la solution).

## Étapes
1. **Configuration Google Cloud (à faire par toi, je fournis un guide pas à pas)** : créer un projet, activer l'API Google Drive, écran de consentement OAuth (portée `drive.appdata` uniquement, non sensible donc pas de vérification lourde), client OAuth « Android » avec le package `com.fhm.radiosphere` et l'empreinte SHA-1 Google Play + SHA-1 de debug.
2. **Plugin natif Java `DriveSyncPlugin`** : connexion via l'API Google Identity (Authorization Client) demandant uniquement `drive.appdata`, puis lecture/écriture d'un fichier `radiosphere_favorites.json` dans `appDataFolder` via l'API REST Drive. Méthodes : `signIn`, `signOut`, `getStatus`, `upload`, `download`.
3. **Pont TypeScript** `src/plugins/DriveSyncPlugin.ts` avec repli silencieux hors Android (même schéma que les autres plugins, enregistrement unique).
4. **Logique de synchro** `src/services/favoritesSync.ts` : format versionné (`version`, `updatedAt`, `favorites`), fusion par `streamUrl` en conservant `collectionName`/`isAndroidAuto` locaux, passage systématique par le filtre de contenu à la restauration, sauvegarde auto avec délai (debounce) depuis `FavoritesContext`.
5. **Interface** : carte dans `SettingsPage.tsx` + modale de restauration, textes traduits dans les 16 langues.
6. **Script PS1** : ajout des dépendances Gradle (`play-services-auth`, Google Identity), copie du plugin Java, enregistrement dans `MainActivity`, règles ProGuard/R8 correspondantes.
7. **Conformité** : mise à jour de la politique de confidentialité (connexion facultative, données stockées uniquement dans le Drive de l'utilisateur, aucune donnée sur nos serveurs) et rappel pour la section « Sécurité des données » de la Play Console.
8. **Tests** : tests unitaires de la fusion (doublons, préservation des collections, stations bloquées supprimées à la restauration).

## Points d'attention
- Pas de changement de version sans ta confirmation (cumulé dans le script 1.5.5 non publié ou nouveau script, à décider au moment du build).
- Test réel obligatoire sur téléphone avec une build signée (la connexion Google échoue si le SHA-1 ne correspond pas — cause probable de l'échec précédent).

## Détails techniques
- Endpoints : `GET drive/v3/files?spaces=appDataFolder&q=name='radiosphere_favorites.json'`, création `POST upload/drive/v3/files?uploadType=multipart` avec `parents:["appDataFolder"]`, mise à jour `PATCH upload/drive/v3/files/{id}?uploadType=media`.
- Jeton d'accès obtenu côté natif via `Identity.getAuthorizationClient().authorize(...)`, jamais stocké en clair ; renouvelé à chaque session.
- Conflits : « dernier `updatedAt` gagne » pour la sauvegarde auto, fusion proposée à la restauration manuelle.
