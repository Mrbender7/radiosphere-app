# Réveil radio Premium

## Objectif

Permettre à un utilisateur Premium de se faire réveiller par sa radio préférée, à l'heure dite, même si l'app est fermée et le téléphone en veille. Le réveil est rangé dans les réglages à côté de la minuterie de sommeil, et la fenêtre « Nouveauté pour vous ! » l'annonce aux utilisateurs Premium à la prochaine mise à jour.

## Ce que l'utilisateur verra

### Dans les réglages

Une nouvelle carte repliable « Réveil radio », placée juste sous « Minuterie de sommeil » (le soir et le matin vont ensemble). Son en-tête affiche l'état d'un coup d'oeil : « Désactivé » ou « Lun.–Ven. 07:00 ».

Contenu de la carte :

- Interrupteur activer / désactiver
- Heure du réveil
- Jours de répétition (7 pastilles ; aucune cochée = une seule fois)
- Station : choix parmi les favoris (par défaut la dernière station écoutée)
- Montée progressive du volume : désactivée, 1 min ou 3 min
- Durée du « Répéter » (snooze) : 5 ou 9 min
- Rappel discret : « Si la radio ne répond pas, la sonnerie de votre téléphone prend le relais »

Pour les non-Premium : même présentation que la minuterie aujourd'hui (carte grisée, cadenas, badge Premium, ouverture de la fenêtre d'achat au toucher).

### Quand le réveil sonne

- La radio démarre, volume qui monte doucement.
- Une notification prioritaire s'affiche, y compris sur l'écran verrouillé, avec deux boutons : « Arrêter » et « Répéter ».
- Si la radio ne démarre pas en 20 secondes (pas de réseau, station morte), la sonnerie d'alarme du téléphone se déclenche à la place.
- Si l'app est ouverte pendant que ça sonne, un bandeau propose « Arrêter », « Répéter » ou « Continuer l'écoute » (la radio passe alors dans le lecteur habituel).
- Arrêt automatique de sécurité après 60 minutes sans réaction.

### Première activation

Android 12 et plus demandent une autorisation « Alarmes et rappels ». Si elle manque, la carte l'explique en une phrase et ouvre directement le bon écran système. Tant qu'elle n'est pas accordée, l'interrupteur reste éteint (pas de faux sentiment de sécurité).

### Fenêtre des nouveautés Premium

- Le réveil apparaît en première ligne (le plus récent en haut), avec une icône réveil.
- Un bouton « Régler mon réveil » ferme la fenêtre et ouvre les réglages sur la carte du réveil.
- La fenêtre se réaffiche une fois pour tous les Premium (nouvelle clé « vu »), date mise à jour.

### Autres endroits mis à jour

- Liste des avantages : page Premium, encart Premium des réglages, fenêtre d'achat, écran de présentation du thème Premium
- Guide d'utilisation : nouvelle section « Réveil radio » avec couronne Premium, plus un conseil pour Xiaomi/Redmi (autoriser le démarrage automatique pour que le réveil survive à un redémarrage)
- Textes dans les 16 langues
- `about.md` et mémoire du projet (le réveil rejoint la liste Premium)

## Ordre de construction

1. Règle de calcul de la prochaine sonnerie + tests
2. Partie Android (planification, sonnerie, secours, snooze, redémarrage)
3. Pont entre l'app et Android
4. Carte « Réveil radio » dans les réglages + bandeau « ça sonne »
5. Fenêtre des nouveautés Premium et listes d'avantages
6. Traductions 16 langues, guide, `about.md`
7. Mise à jour du script de build et de `VERSIONS.md` (voir ci-dessous)

## Limites assumées

- Un seul réveil dans cette première version.
- Sur Windows et Linux, le réveil ne fonctionne que si l'app reste ouverte ; la carte le dit clairement.
- Pas d'écran plein écran par-dessus le verrouillage : Google réserve cette autorisation aux apps d'appel et aux horloges, et la demander exposerait l'app à un refus. La notification avec boutons sur l'écran verrouillé suffit.

## Script de build et version

Le script de build fait partie de ce chantier, il est mis à jour en même temps que le reste :

- Copie des quatre nouveaux fichiers Android du réveil, comme pour `RadioAutoPlugin.java`
- Ajout des deux autorisations, du service et des deux receivers dans le manifest
- Enregistrement du réveil dans `MainActivity`
- Règles de protection du code (R8) pour les nouvelles classes
- Ligne de contrôle en console pour chaque étape (« [OK] Réveil : ... »), pour voir tout de suite si une injection a échoué
- Rappel de fin de script complété : tests du réveil à faire sur le téléphone

Numéro de version : selon la règle du projet, ces ajouts sont cumulés dans le script de la version en préparation, `radiosphere_v1_5_6.ps1` (1.5.6 / 30), avec ses notes dans `VERSIONS.md`. Je ne change pas le numéro sans ton accord : si la 1.5.6 est déjà partie chez Google, dis-le et je crée `radiosphere_v1_6_0.ps1` (1.6.0 / 31) avec notes de version 17 locales et rappel Play Store (fiches uk/sv/tr/pl, nom « Radio Sphere »).

## Détails techniques

### Pourquoi une partie native

Le son de l'app passe par la WebView (`globalAudio` dans `PlayerContext.tsx`). App fermée ou téléphone en veille, aucun minuteur JavaScript ne se déclenche. Le réveil doit donc être planifié et joué par Android lui-même, sans dépendre de la WebView.

```text
Réglages (React) --schedule()--> AlarmPlugin --> AlarmManager.setAlarmClock()
                                                       |
                                              (heure atteinte)
                                                       v
                                               AlarmReceiver
                                                       v
                                 AlarmService (premier plan, mediaPlayback)
                                   ExoPlayer, flux USAGE_ALARM, fade-in
                                   20 s sans son -> sonnerie système
                                   notification : Arrêter / Répéter
                                                       |
                                    réarme la prochaine occurrence
```

### Fichiers natifs (Java, dossier `android-auto/`, copiés par le script comme `RadioAutoPlugin.java`)

- `AlarmPlugin.java` : `schedule`, `cancel`, `getState`, `canScheduleExact`, `openExactAlarmSettings`, `stopRinging`, `snooze` ; événement `alarmRinging` vers JS.
- `AlarmReceiver.java` : reçoit l'alarme, démarre `AlarmService`.
- `AlarmService.java` : service de premier plan de type `mediaPlayback` (type déjà déclaré dans l'app, aucun nouveau type à justifier). ExoPlayer 2.19.1 est déjà une dépendance du build. Attributs audio `USAGE_ALARM` pour sonner même si le volume « média » est à zéro. Secours : `RingtoneManager.TYPE_ALARM`, aucun fichier son à embarquer. Arrêt auto 60 min. Service séparé de `RadioBrowserService` pour ne prendre aucun risque sur Android Auto.
- `AlarmBootReceiver.java` : réarme le réveil après redémarrage du téléphone.
- Configuration du réveil et libellés traduits (« Arrêter », « Répéter », titre) stockés dans `SharedPreferences` au moment de la planification, pour que tout fonctionne app fermée.
- Canal de notification dédié `radio_alarm` (importance haute), distinct de `radio_auto_playback`.

### Manifest et script de build

- Autorisations ajoutées : `SCHEDULE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED`. Pas de `USE_EXACT_ALARM` ni de `USE_FULL_SCREEN_INTENT` (réservées par Google aux apps dont c'est la fonction principale).
- Déclaration des deux receivers et du service, `registerPlugin(AlarmPlugin.class)` dans `MainActivity`.
- Règles ProGuard pour les nouvelles classes (R8 est actif depuis la 1.5.5).
- À confirmer dans la Play Console à l'envoi : aucune déclaration n'est attendue pour `SCHEDULE_EXACT_ALARM`, mais je le vérifierai dans la documentation Google avant de finaliser le script.

### Côté app

- `src/plugins/AlarmPlugin.ts` : instance unique (règle singleton du projet).
- `src/lib/alarmSchedule.ts` : fonction pure `nextAlarmTime(config, now)` (heure + jours → prochaine date), utilisée pour l'affichage et pour le repli Windows/Linux. Tests dans `src/test/alarmSchedule.test.ts` : réveil unique aujourd'hui/demain selon l'heure, jours répétés, passage de semaine, changement d'heure.
- `src/contexts/AlarmContext.tsx` : état du réveil (persisté en local), planification native, écoute de `alarmRinging`, repli minuteur quand la plateforme n'est pas Android. Monté dans `Index.tsx` à côté de `SleepTimerProvider`.
- `src/components/AlarmCard.tsx` (carte des réglages, pour ne pas alourdir `SettingsPage.tsx`) et `AlarmRingingBanner.tsx`.
- Garde Premium : la planification est refusée si `isPremium` est faux ; si le Premium est perdu, le réveil est annulé côté Android.
- Filtre de contenu : la station choisie repasse par `contentFilter` avant planification.
- « Continuer l'écoute » : arrêt du service natif puis `play(station)` du lecteur habituel, pour éviter deux sons simultanés.
- `PremiumNewsModal.tsx` : nouvelle clé `radiosphere_premium_news_v1_6_0_alarm_seen`, bloc réveil en tête, bouton qui émet un événement repris par `Index.tsx` pour ouvrir l'onglet Réglages sur la carte.

### Vérification

- Tests unitaires de la règle de calcul.
- Carte, verrouillage Premium, fenêtre des nouveautés et repli « app ouverte » vérifiés dans l'aperçu.
- La partie Android ne peut pas être exécutée ici : liste de tests à faire sur ton téléphone après le build (app fermée, écran éteint, mode avion pour le secours, redémarrage, snooze, Redmi).

## Idées optionnelles

- Plusieurs réveils
- Raccourci réveil dans le lecteur plein écran
- Enchaînement « minuterie le soir + réveil le matin » en un seul geste
