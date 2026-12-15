# Radio Sphere 1.8.1 (44) — widgets Lecture et Réveil

## Objectif

Préparer une nouvelle version Android avec :
1. un widget **Lecture** réellement fonctionnel, y compris lorsque l’application est fermée ;
2. un second widget **Réveil**, réservé à Premium, qui affiche l’heure, les jours et la station, et permet d’activer ou désactiver le réveil.

La version passe à **1.8.1 — versionCode 44**, avec un nouveau script `radiosphere_v1_8_1.ps1`. L’expérience Google TV, Android Auto et l’interface téléphone ne changent pas visuellement.

## 1. Réparer le widget Lecture

- Afficher la dernière station connue, son logo et le bon bouton Lecture/Pause dès l’ajout du widget, après un redémarrage ou lorsque Android le redessine.
- Brancher le bouton Lecture/Pause dans tous les cas :
  - application ouverte : transmettre l’action au lecteur actuel, sans double lecture entre le Web et Android ;
  - application fermée : ouvrir Radio Sphere et reprendre la dernière station réellement écoutée ;
  - aucune station connue : ouvrir simplement l’application.
- Permettre aussi d’ouvrir Radio Sphere en touchant le fond ou le nom de la station.
- Mettre le widget à jour aux mêmes moments que la notification : changement de station, démarrage réel, mise en pause, arrêt et arrivée du logo.
- Conserver le fond `#1A1A2E`, le logo en `centerCrop` avec transparence et le placeholder existant.
- Ajouter les descriptions d’accessibilité aux commandes.

## 2. Créer le widget Réveil Premium

Le widget présente :
- l’heure du prochain réveil ;
- les jours de répétition, ou la mention « Une fois » ;
- le nom de la station choisie ;
- un interrupteur Activé/Désactivé.

Comportement :
- **Désactiver** annule l’alarme Android et toute répétition en attente, puis met immédiatement le widget et l’application à jour.
- **Activer** réutilise la station et les réglages déjà enregistrés, calcule la prochaine occurrence et programme l’alarme Android existante.
- Sans station configurée, toucher le widget ouvre directement la carte **Réveil radio** dans les réglages.
- Si l’autorisation Android « Alarmes et rappels » manque, le réveil reste désactivé et l’application ouvre la carte Réveil pour expliquer l’autorisation ; le widget ne doit jamais afficher un état actif fictif.
- Pour un utilisateur non Premium, le widget reste informatif et son activation ouvre le parcours Premium, sans contourner le verrouillage.
- Après un réveil unique, un redémarrage, un changement d’heure ou une modification dans l’application, l’affichage du widget est recalculé.
- Le widget utilise les libellés de la langue de l’application, avec les 17 langues existantes.

## 3. Synchronisation et annonce Premium

- Ajouter une action d’ouverture native consommée une seule fois par l’application, qui réutilise l’événement existant `open-alarm-settings`.
- Au retour dans l’application, relire l’état natif dans les deux sens : un réveil activé depuis le widget doit apparaître activé dans Réglages, et inversement.
- Synchroniser nativement l’état Premium nécessaire au widget, sans modifier les règles d’achat ni afficher de prix.
- Annoncer le widget Réveil en première ligne de la fenêtre **« Nouveauté pour vous ! »**, avec une nouvelle clé de lecture et les traductions associées.

## 4. Version et documentation

- Créer `radiosphere_v1_8_1.ps1` avec **VersionName 1.8.1**, **VersionCode 44**, nouveau dossier de sortie et messages de fin adaptés.
- Mettre à jour `CURRENT_APP_VERSION`, `public/version.json`, la page de bienvenue, `VERSIONS.md`, le badge du README et `releaseVersion.test.ts`.
- Préparer les notes Google Play 1.8.1 dans les 17 langues.
- Documenter les deux widgets dans `about.md`, `android-auto/AGENTS.md` et la mémoire du projet.

## Détails techniques

- Déplacer le fournisseur du widget Lecture dans `android-auto/RadioWidgetProvider.java` au lieu de le générer uniquement dans le PowerShell.
- Ajouter `android-auto/AlarmWidgetProvider.java`, sa mise en page et ses métadonnées ; les deux fichiers natifs seront copiés par le script avec remplacement du package.
- Étendre `RadioBrowserService.java` avec une commande de widget distincte et un point unique de rafraîchissement, sans changer les règles de lecture Android Auto.
- Réutiliser `AlarmReceiver.arm()`, `cancelAll()`, `computeNext()` et `RadioAlarmPrefs` : aucune seconde logique de planification et aucune nouvelle permission d’alarme.
- Ne jamais ajouter `USE_EXACT_ALARM` ni `USE_FULL_SCREEN_INTENT`.
- Déclarer les deux receivers et ressources dans le manifest généré, avec les vérifications de packaging correspondantes.
- Le widget Réveil reste un widget d’écran d’accueil Android : rien n’est ajouté à Google TV, Windows ou Linux.

## Vérifications

Tests automatisés :
- version 1.8.1 (44), page de bienvenue et script actif cohérents ;
- présence des fichiers, copies, ressources et receivers des deux widgets dans le script ;
- calcul existant des alarmes unique et répétée conservé ;
- ouverture de la carte Réveil consommée une seule fois et synchronisation de l’état ;
- suite de tests existante, notamment Android Auto et TV.

Tests Android à effectuer après le build :
- Lecture/Pause avec l’app ouverte, en arrière-plan et complètement fermée ;
- station, logo et état corrects après redémarrage du téléphone ;
- activation/désactivation du réveil depuis le widget puis depuis l’app ;
- réveil unique, répété, permission refusée, utilisateur non Premium et redémarrage ;
- absence de régression sur Android Auto et Google TV.

Le fonctionnement réel des widgets ne pourra être validé définitivement que sur un téléphone Android après compilation de l’AAB/APK.
