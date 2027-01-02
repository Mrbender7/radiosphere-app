# RadioSphere — Historique des versions

---

## v1.8.7 — 2 janvier 2027 — *Optimisation Android et mémoire*

**Statut :** En préparation — incrémentation confirmée par Franck ; aucun upload immédiat prévu
**Package :** `com.fhm.radiosphere` — VersionCode **50**
**Script :** `radiosphere_v1_8_7.ps1` — seul script actif ; 1.8.6 archivé sans modification

- Remplacement explicite du fichier ProGuard Android sans optimisation par `proguard-android-optimize.txt`, même lorsque Capacitor référence déjà les règles du projet ; arrêt si le fichier final reste sans optimisation.
- Protections existantes de Capacitor, lecture, Chromecast et achats conservées ; aucune migration Android Gradle ni assouplissement global des règles `-keep`.
- Cache réutilisable de pochettes natives libéré sur les signaux Android de pression mémoire / interface masquée ; image courante des notifications, widgets et session conservée, sans recyclage forcé ni arrêt audio.
- Bienvenue et métadonnées synchronisées, notes Google Play dans 17 locales. Pourcentages R8 réels et lecture/Cast/achats/Android Auto à confirmer après compilation Android et analyse du nouvel AAB.

---

## v1.8.6 — 31 décembre 2026 — *Informations station et lecteurs harmonisés*

**Statut :** En ligne en tests internes — confirmé par Franck le 2 janvier 2027
**Package :** `com.fhm.radiosphere` — VersionCode **49**
**Script :** `archives/radiosphere_v1_8_6.ps1` — conservé sans modification

- Bouton « i » en haut à gauche de l’artwork du lecteur plein écran : fiche Radio Browser chargée à la demande par UUID, données regroupées en présentation, qualité audio, activité/contrôles et détails techniques ; repli explicite sur les infos connues en cas de panne.
- Égaliseur centré en modale opaque, y compris avec le thème Premium ; contrôles, fermeture et réglages conservés.
- Visuels transparents Lecture/Pause, TimeBack et Égaliseur, trois commandes plein écran de même taille, Lecture en premier et halos synchronisés même quand le buffer démarre plus tard.
- Barre de volume du plein écran retirée, badge Direct centré entre artwork et titre, genres du mini-lecteur sur une ligne avec défilement avant lecture et en pause.
- Compteur exact Radio Browser en bienvenue et guide, logos bienvenue / Podcast Sphere / stations sans artwork actualisés, alerte permissions évitée dans l’aperçu web.
- Médias inclus localement dans le script Android ; bienvenue et métadonnées 1.8.6 ; notes Google Play dans 17 locales.

---

## v1.8.5 — 28 décembre 2026 — *TimeBack Machine : bobines continues et stabilité Android*

**Statut :** En cours d’approbation Google Play — confirmé par Franck le 31 décembre 2026
**Package :** `com.fhm.radiosphere` — VersionCode **48**
**Script :** `archives/radiosphere_v1_8_5.ps1` — conservé sans modification

- Les deux bobines de la cassette TimeBack Machine tournent désormais dès que la lecture est active (direct, retour arrière et plus vite en enregistrement), avec des durées stables sans à-coups et un arrêt sur place en pause.
- Fin des flashs entre la TimeBack Machine et le lecteur plein écran sur Android : le lecteur sous-jacent et sa vidéo décorative sont mis en pause et masqués tant que la TimeBack Machine est ouverte, et l’ombre portée est isolée sur la coque statique.
- Bienvenue et mise à jour synchronisées sur **1.8.5** ; notes Google Play dans 17 locales (`docs/release-notes/1.8.5.txt`).
- Script de build nettoyé (31 décembre 2026) : l’historique des versions ne figure plus dans le script, il reste ici ; en-tête, étapes et liste de tests décrivent uniquement le build courant ; arrêt net si le clonage ou la synchronisation Capacitor échoue ; étape inutile du pied de page de bienvenue retirée. Aucun changement dans l’application.

---

## v1.8.4 — 28 décembre 2026 — *TimeBack Machine : cassette et statut*

**Statut :** Publiée — confirmé par Franck le 28 décembre 2026
**Package :** `com.fhm.radiosphere` — VersionCode **47**
**Script :** `archives/radiosphere_v1_8_4.ps1`

- Nouvelle cassette détaillée graphite/cuivre : étiquette avec nom de station, bobines animées et logo dynamique.
- Un seul bandeau grand public remplace les informations debug et leur doublon : direct, pause, différé, préparation et enregistrement.
- Textes dans les 16 langues de l’app, durées affichées selon Standard/Premium, sans modifier la lecture ou les commandes.
- Visuel WebP optimisé (249 Ko), inclus localement dans le script Android.
- Bienvenue et mise à jour synchronisées sur **1.8.4** ; notes Google Play dans 17 locales.
- Aperçu téléphone/tablette/TV/RTL et états vérifiés ; 244 tests réussis avant incrémentation. AAB et appareils Android réels à confirmer après compilation.

---

## v1.8.3 — Décembre 2026 — *Nouvel artwork des stations sans logo*

**Statut :** En ligne — confirmé par Franck le 28 décembre 2026
**Package :** `com.fhm.radiosphere` — VersionCode **46**
**Script :** `archives/radiosphere_v1_8_3.ps1`

- Nouvelle sphère simplifiée, recadrée avec une fine marge noire, pour les stations sans artwork : cartes, mini-lecteur, plein écran, historique, TimeBack Machine et Google TV.
- Même ressource native optimisée dans Android Auto, les notifications Android et le widget Lecture ; les logos réels et la lecture restent inchangés.
- Chromecast Web et natif reçoivent une URL HTTPS publique du nouveau visuel ; le récepteur l’affiche aussi si le logo distant échoue. Le récepteur hébergé doit être reporté séparément dans RadioSphere SITE.
- Notifications Windows/Linux : la sphère remplace l’icône générique de l’app lorsqu’une station n’a pas de logo.
- Images allégées : WebP 640 × 640 (26 Ko) pour l’app et JPEG 512 × 512 (33 Ko) pour Android.
- Bienvenue et mise à jour affichent **1.8.3** ; notes Google Play dans les 17 locales.
- À confirmer après build : rendu Android Auto, notifications, widget et vraie session Chromecast après déploiement du récepteur.

---

## v1.8.2 — Décembre 2026 — *Reprise du widget Lecture et favoris*

**Statut :** En préparation — incrémentation confirmée par Franck
**Package :** `com.fhm.radiosphere` — VersionCode **45**
**Script :** `archives/radiosphere_v1_8_2.ps1`

- Widget Lecture : bouton relié directement à l’activité Android ; action avec station complète conservée jusqu’à l’installation du lecteur, même après fermeture de l’app. À chaud, le bouton conserve la lecture/pause sans recharger la station déjà sélectionnée.
- Dernière station sauvegardée dès la transmission au natif, sans attendre le service ; repli sur l’ancien état de lecture pour les installations existantes.
- Favoris : sections A-Z ouvertes par défaut et commandes « Tout ouvrir / Tout fermer » dans les quatre classements.
- Aucune permission supplémentaire, aucun réveil ou démarrage audio spontané. Réveil et navigation Google TV inchangés.
- Bienvenue et mise à jour affichent **1.8.2** ; notes Google Play dans les 17 locales.
- À confirmer sur téléphone : démarrage à froid et app suspendue, pause/reprise à chaud, Android 12+ ; AAB et code natif non compilés dans cet environnement.

---

## v1.8.1 — Décembre 2026 — *Widgets Lecture et Réveil*

**Statut :** Envoyée en tests internes sur Google Play (confirmé par Franck)
**Package :** `com.fhm.radiosphere` — VersionCode **44**
**Script :** `radiosphere_v1_8_1.ps1` (`radiosphere_v1_8_0.ps1` intact)

- Widget Lecture réparé : nom, logo et état fournis par le service Android, bouton Lecture/Pause branché à chaud, ouverture et reprise de la dernière station à froid, ouverture de l'app au toucher du fond.
- Nouveau widget Réveil Premium : heure, jours ou « une fois », station et interrupteur. Il réutilise `AlarmReceiver.arm()` / `cancelAll()`, sans nouvelle permission ni planification parallèle.
- L'état Premium, la langue, les modifications de l'app, les réveils uniques, les redémarrages et changements d'heure resynchronisent le widget. L'app relit aussi une activation faite depuis l'écran d'accueil.
- Annonce Premium renouvelée, textes dans les 16 langues de l'app et notes Play Store dans les 17 locales.
- Page de bienvenue et fenêtre de mise à jour synchronisées sur **1.8.1**.
- À valider sur téléphone après build : widgets à chaud et à froid, permission « Alarmes et rappels », Premium, redémarrage, Android Auto et TV.

---

## v1.8.0 — Décembre 2026 — *Clavier des favoris à la demande*

**Statut :** Envoyée sur Google Play (confirmé par Franck)
**Package :** `com.fhm.radiosphere` — VersionCode **43**
**Script :** `radiosphere_v1_8_0.ps1` (`radiosphere_v1_7_9.ps1` intact)

- À l'ouverture de « Modifier le favori », le focus va sur la fenêtre et non sur le champ Collection : le clavier Android attend un toucher du champ. La saisie et l'enregistrement restent disponibles.
- Aucun changement du focus ni de la saisie à la télécommande sur Google TV.
- Inclut le retrait précédent du logo d'onde décoratif dans le menu TV.
- Page de bienvenue et fenêtre de mise à jour synchronisées sur **1.8.0**.
- Tests du focus téléphone / TV et des versions ; clavier Android réel à confirmer après build.

---

## v1.7.9 — Décembre 2026 — *Passerelle Podcast Sphere et favoris qui restent en place*

**Statut :** Envoyée sur Google Play (confirmé par Franck)
**Package :** `com.fhm.radiosphere` — VersionCode **42**
**Script :** `radiosphere_v1_7_9.ps1` (`radiosphere_v1_7_8.ps1` intact)

- « Un replay / podcast existe pour cette station » : encart dans « Modifier le favori » (trois points) et bouton rond dans le lecteur plein écran, seulement quand un résultat existe. Gratuit pour tous, masqué sur Google TV, absent d'Android Auto.
- Recherche iTunes à la demande, une station à la fois, résultat gardé 7 jours sur l'appareil (`src/lib/podcastDiscovery.ts`, testé) : nom nettoyé, noms trop génériques ignorés, podcast retenu seulement s'il est publié par la radio elle-même ou porte son nom complet (un nom d'un seul mot comme « Mint » n'est jamais reconnu par un simple titre), aucune limite d'âge (un podcast arrêté reste proposé ; l'âge ne sert qu'à départager), seconde recherche sur le nom placé avant un séparateur.
- Le bouton ouvre Podcast Sphere sur le podcast (`podcastsphere://podcast?id=…&feed=…`, `RadioAutoPlugin.openPodcastSphere`), sinon sa fiche Google Play. Tant que Podcast Sphere ne gère pas ce lien, c'est la fiche Google Play qui s'ouvre. Aucune permission ajoutée.
- La liste derrière une fenêtre ne remonte plus en haut : le verrou de défilement des fenêtres rendait la page aussi haute que son contenu (`html body[data-scroll-locked]` dans `src/index.css`). Vérifié dans l'aperçu pour Annuler et Enregistrer.
- Utilisateurs gratuits : « Modifier le favori » n'ouvre plus l'offre Premium dès l'ouverture.
- Page de bienvenue : le numéro affiché suit désormais `CURRENT_APP_VERSION` (elle était restée en 1.7.6), test ajouté.
- Notes Play Store : `.lovable/release-notes-v1.7.9-playstore.txt` (17 locales).
- À valider sur téléphone après le build : ouverture de Podcast Sphere / de Google Play.

---

## v1.7.8 — Décembre 2026 — *Android Auto : reprise au démarrage et commandes au volant*

**Statut :** En préparation
**Package :** `com.fhm.radiosphere` — VersionCode **41**
**Script :** `radiosphere_v1_7_8.ps1` (`radiosphere_v1_7_7.ps1` intact)

Android Auto uniquement ; téléphone, Google TV, réveil et Chromecast inchangés :
- « Lecture » demandée par la voiture charge réellement la dernière station : plus de bouton sur « pause » sans son. L'état passe par « chargement », puis « lecture » quand le son sort.
- Aucun démarrage non demandé (règle MA-1 conservée).
- Voiture connectée : lecture, pause, suivant et précédent sont traités par le lecteur natif, app ouverte ou non (`shouldForwardToJs`, miroir de `src/lib/carPlayback.ts`, testé).
- Suivant/précédent dès le premier écran : favorites cochées pour Android Auto, sinon stations récentes.
- La station écoutée sur le téléphone devient la « dernière station » de la voiture.
- Son refusé (appel) ou flux mort : le bouton revient sur « lecture ». Une pause pendant le chargement est respectée.
- Une station choisie sur le téléphone pendant que la voiture est connectée sort par la voiture (`playTarget`, `getCarState`).
- Diagnostic : `adb logcat -s RadioSphereAA`.
- Notes Play Store : `.lovable/release-notes-v1.7.8-playstore.txt` (17 locales).
- À valider en voiture ou avec le Desktop Head Unit : le code natif n'a pas été compilé ici.

---

## v1.7.7 — Décembre 2026 — *Google TV : clavier sans message technique*

**Statut :** Envoyée sur Google Play
**Package :** `com.fhm.radiosphere` — VersionCode **40**
**Script :** `radiosphere_v1_7_7.ps1` (`radiosphere_v1_7_6.ps1` intact)

- Suppression de tous les messages techniques d'ouverture du clavier (`KB_CLOSED` et erreurs de diagnostic).
- Ouverture, déverrouillage, resélection, validation et navigation inchangés ; journaux `[TV-KB]` conservés.
- Le clavier fonctionne sur le téléviseur selon le test de Franck ; son premier démarrage peut dépasser une seconde.
- Aucun changement sur téléphone ni dans le code natif.

---

## v1.7.6 — Décembre 2026 — *Localisation précise retirée, égaliseur éteint au lancement*

**Statut :** Envoyée sur Google Play
**Package :** `com.fhm.radiosphere` — VersionCode **39**
**Script :** `radiosphere_v1_7_6.ps1` (`radiosphere_v1_7_5.ps1` intact)

Téléphone et TV :
- Règle Google Play « Minimum Scope Location » (27/01/2027) : `ACCESS_FINE_LOCATION` n'est plus déclarée et est retirée du manifest fusionné (`tools:node="remove"`). Aucun formulaire à remplir une fois cet AAB publié.
- Chromecast : `NEARBY_WIFI_DEVICES` seul sur Android 13+, `ACCESS_COARSE_LOCATION` (`maxSdkVersion="32"`) sur Android 12 et moins (`CastPlugin.java`).
- Égaliseur toujours éteint à l'ouverture de l'app, bandes conservées (`startupSettings` dans `src/lib/equalizerActivation.ts`, testée) : plus de message d'erreur au lancement.
- Notes Play Store : `.lovable/release-notes-v1.7.6-playstore.txt` (17 locales).
- À valider : Chromecast sur un téléphone Android 13+ ; Play Console ne doit plus lister la localisation précise.

---

## v1.7.5 — Décembre 2026 — *Google TV : clavier de saisie fiabilisé*

**Statut :** Envoyée sur Google Play
**Package :** `com.fhm.radiosphere` — VersionCode **38**
**Script :** `radiosphere_v1_7_5.ps1` (`radiosphere_v1_7_4.ps1` intact)

Uniquement sur TV, téléphone inchangé :
- Constat sur le Peaq PGS4000 : OK sur une zone de texte ne déclenchait rien, la panne était avant la fenêtre de saisie.
- OK reconnu de deux façons : par la page (Enter, Select, codes 13 et 23) et par Android avant la WebView (`MainActivity.dispatchKeyEvent` → `RadioAutoPlugin.onRemoteOk` → événement `tvOk`), une seule ouverture par appui. La touche n'est jamais consommée.
- Fenêtre de saisie Android abandonnée (aucun clavier dans l'émulateur) : retour au clavier habituel du téléviseur. Une zone de texte reste en lecture seule tant que la télécommande ne fait que passer dessus ; OK la déverrouille et ouvre le clavier ; valider ou quitter la zone la reverrouille. Règle `okAction` dans `src/lib/tvTextEntry.ts`, testée. Les résultats se mettent de nouveau à jour lettre par lettre.
- Le clavier est aussi demandé à Android (`RadioAutoPlugin.showKeyboard`, deux essais) ; `promptText` est retiré.
- Plus d'échec silencieux : message traduit avec un code (`NO_ACTIVITY`, `KEYBOARD_FAILED`, `UNIMPLEMENTED`…).
- Notes Play Store : `.lovable/release-notes-v1.7.5-playstore.txt` (17 locales).
- À valider sur le téléviseur : recherche, filtre genre et pays, champs des favoris ; noter tout code affiché.

---

## v1.7.4 — Décembre 2026 — *Animation du lecteur plein écran*

**Statut :** En préparation (test interne)
**Package :** `com.fhm.radiosphere` — VersionCode **37**
**Script :** `radiosphere_v1_7_4.ps1` (`radiosphere_v1_7_3.ps1` intact)

- Nouvelle vidéo carrée et image fixe assortie dans le plein écran, espace de 99 px conservé.
- Animation en boucle pendant la lecture ; pause fige l’image sans retour à zéro.
- Médias téléchargés et intégrés localement par le PS1 avant compilation pour la WebView Android, sans accès CDN à l’exécution.
- Correctif clavier Google TV de la 1.7.3 conservé.
- Notes Play Store : `.lovable/release-notes-v1.7.4-playstore.txt` (17 locales).
- À confirmer après build : vidéo sur téléphone/TV, clavier natif sur Peaq PGS4000 ; récupérer `mapping.txt`.

---

## v1.7.3 — Décembre 2026 — *Google TV : saisie de texte*

**Statut :** En préparation (test interne)
**Package :** `com.fhm.radiosphere` — VersionCode **36**
**Script :** `radiosphere_v1_7_3.ps1` (`radiosphere_v1_7_2.ps1` intact)

Uniquement sur TV, téléphone inchangé :
- ⌨️ **Saisie de texte** : OK sur une zone de texte ouvre une fenêtre de saisie Android avec le clavier du téléviseur (`RadioAutoPlugin.promptText`) ; valider recopie le texte dans le champ, Retour ou Annuler ne change rien. Règle dans `src/lib/tvTextEntry.ts`, testée.
- Cause : sur le Peaq PGS4000, la demande de clavier pour la page web (`showKeyboard`, 1.7.2) restait sans effet dans tous les champs ; elle est retirée, la page web n'ouvre plus jamais son propre clavier sur TV.
- Conséquence : sur TV, les résultats se mettent à jour à la validation et non lettre par lettre.
- Notes Play Store : `.lovable/release-notes-v1.7.3-playstore.txt` (17 locales).
- À valider sur le téléviseur : ouverture de la fenêtre et du clavier dans la recherche, les filtres genre et pays, la minuterie et le nom d'une collection.

---

## v1.7.2 — Décembre 2026 — *Google TV : télécommande*

**Statut :** En préparation (test interne)
**Package :** `com.fhm.radiosphere` — VersionCode **35**
**Script :** `radiosphere_v1_7_2.ps1` (`radiosphere_v1_7_1.ps1` intact)

Uniquement sur TV, téléphone inchangé :
- ⌨️ **Clavier** : OK sur une zone de texte demande le clavier à Android (`RadioAutoPlugin.showKeyboard`) ; la WebView ne l'ouvrait pas seule sur le téléviseur.
- ❤️ **Cœur** : dans les listes (recherche, favoris), flèche droite = cœur puis trois points, flèche gauche = retour sur la station, haut / bas = station voisine (`pickRowControl`, `rowExit`, `data-tv-row`).
- 🎚️ **Mini-lecteur** : flèche droite en bout de ligne = mini-lecteur ; haut ou gauche = retour à l'élément d'origine.
- 🎼 **Catégories** : les cases « Explorer par genre » de l'accueil sont sélectionnables (elles n'étaient pas déclarées comme boutons).
- 📂 **Réglages** : la télécommande ignore les options d'un menu replié (`isClippedAway`) ; OK sur le titre déroule le menu.
- 👋 **Page de bienvenue** : sur TV, les quatre encarts et les réseaux sociaux sont retirés et « Commencer » est sélectionné d'emblée (`data-tv-autofocus`).
Téléphone et TV :
- 🎛️ **Égaliseur** : activé et mémorisé, il attend la première station au lancement au lieu d'afficher une erreur et de se bloquer (`equalizerStep`) ; l'interrupteur n'est plus grisé, chaque nouvelle station est réessayée, messages traduits en 16 langues.
- 🖼️ **Images** : bouton TimeBack (2,3 Mo → 13 Ko) et image de remplacement (1,4 Mo → 53 Ko) allégés en WebP ; logos des favoris et des récents chargés en avance.
- Notes Play Store : `.lovable/release-notes-v1.7.2-playstore.txt` (17 locales).
- À valider sur le téléviseur : ouverture réelle du clavier sur OK, égaliseur au lancement.
- Limite connue : une fois l'égaliseur en marche, une station qui interdit le traitement du son (CORS) peut ne pas démarrer ; à confirmer sur appareil.

---

## v1.7.1 — Décembre 2026 — *Google TV : finitions*

**Statut :** En préparation (test interne)
**Package :** `com.fhm.radiosphere` — VersionCode **34**
**Script :** `radiosphere_v1_7_1.ps1` (`radiosphere_v1_7_0.ps1` intact)

Uniquement sur TV, téléphone inchangé :
- ⌨️ **Clavier** : une zone de texte sélectionnée reste clavier fermé ; OK l'ouvre (`useTvNavigation`, `inputmode="none"` jusqu'à OK).
- 🎚️ **Mini-lecteur** : boutons lecture, favori et égaliseur retirés ; OK ouvre le lecteur plein écran.
- 🔆 **Surbrillance** : cadre du mini-lecteur dessiné vers l'intérieur, marge de défilement autour de l'élément sélectionné.
- 🎮 **Télécommande** : le contenu de la page est parcouru avant le mini-lecteur (`pickNeighborInAreaFirst`), le bouton « Plus de stations » redevient accessible.
- 🌙 **Économiseur d'écran** : l'app ne garde plus l'écran allumé pendant la lecture sur TV (`shouldKeepScreenOn`).
- Notes Play Store : `.lovable/release-notes-v1.7.1-playstore.txt` (17 locales).
- À valider sur le téléviseur : ouverture réelle du clavier sur OK, démarrage de l'économiseur d'écran avec le son qui continue.

---

## v1.7.0 — Novembre 2026 — *Google TV / Android TV*

**Statut :** En préparation
**Package :** `com.fhm.radiosphere` — VersionCode **33**
**Script :** `radiosphere_v1_7_0.ps1`
**Retour arrière :** `radiosphere_v1_6_1.ps1` intact (repère git `f611aa1`).

- 📺 **Google TV / Android TV** : le même AAB s'installe sur téléphone et sur télévision. Entrée `LEANBACK_LAUNCHER`, bannière `tv_banner.png`, matériel (tactile, GPS, Wi-Fi, Bluetooth, micro) déclaré facultatif. Aucune nouvelle permission.
- 🎮 **Télécommande** : sélection déplacée aux flèches vers l'élément le plus proche (`src/lib/tvFocus.ts`), OK pour valider, Retour ferme la fenêtre du dessus puis suit l'ordre habituel ; sur l'accueil, un seul Retour propose de quitter.
- 🛋️ **Interface Salon** (TV uniquement) : menu vertical à gauche, grilles élargies, lecteur plein écran en paysage, TimeBack Machine compacte, halo bleu-violet sur la sélection.
- 🙈 **Masqué sur TV** : Chromecast, réveil radio, import/export des favoris, partage, autres apps, réseaux sociaux, options Android Auto, enregistrement, curseur de volume, copier / YouTube / Spotify de l'historique. Les liens web affichent leur adresse au lieu d'ouvrir un navigateur.
- 🔒 **Un seul interrupteur** : `src/lib/tvMode.ts` (réponse native `RadioAutoPlugin.getDeviceInfo`, classe `tv` sur `<html>`, variante Tailwind `tv:`). Hors TV, aucun style ni comportement nouveau.
- 🐛 **Correctif** : un titre de chanson court clignotait dans le lecteur plein écran (comparaison de largeurs arrondies dans une zone ajustée au texte) ; règle dans `src/lib/marqueeFit.ts`.
- Notes Play Store : `.lovable/release-notes-v1.7.0-playstore.txt` (17 locales). Bannière Play Console 1280x720 fournie dans les fichiers.
- À valider après build : non-régression téléphone, émulateur Google TV, vraie TV (son, titres, touches média, achat Premium, veille). Play Console : ajouter le facteur de forme Android TV, capture 1920x1080.

---

## v1.6.1 — Novembre 2026 — *Titres défilants et réglages*

**Statut :** En préparation
**Package :** `com.fhm.radiosphere` — VersionCode **32**
**Script :** `radiosphere_v1_6_1.ps1`

- Défilement discret des chansons longues dans le mini lecteur et le plein écran, à 40 px/s ; titres courts immobiles, icône fixe, adaptation aux changements de largeur et aux polices.
- Réduction des animations : texte statique déplaçable manuellement et accessible intégralement aux lecteurs d'écran.
- En-tête des réglages : « Radio Sphere » sur une ligne, « Réglages » aligné sur les cartes.
- Android Auto : vérification de la transmission du titre nettoyé (limite existante de sécurité : 150 caractères), sans troncature supplémentaire dans MediaSession ; l'animation dépend du véhicule.
- Notes Play Store : `.lovable/release-notes-v1.6.1-playstore.txt` (17 locales).
- À valider après build : réglages Android, chansons longues et Android Auto. Récupérer `mapping.txt` et vérifier la synchronisation GitHub avant de lancer le script.

---

## v1.6.0 — Novembre 2026 — *Titre de la chanson en cours + historique des chansons Premium*

**Statut :** En préparation
**Package :** `com.fhm.radiosphere` — VersionCode **31**
**Script :** `radiosphere_v1_6_0.ps1`

### Changements

- 🎵 **Titre de la chanson en cours** (gratuit) : affiché sous le nom de la station dans le mini lecteur et le plein écran, et en première ligne de la notification, de l'écran de verrouillage et d'Android Auto (station en deuxième ligne). Lecture native du titre envoyé par la station (`IcyMetadataReader.java`), règle de nettoyage testée (`src/lib/songTitle.ts` ↔ `SongTitleCleaner.java`). Interrupteur « Afficher le titre en cours » dans les réglages. Masqué en différé (TimeBack Machine).
- 🕘 **Historique des chansons Premium** : 200 derniers titres entendus, avec Copier / YouTube / Spotify / Relancer la station ; bouton dans le plein écran et entrée dans les réglages ; annoncé dans la fenêtre « Nouveauté pour vous ! », la page Premium et le guide.
- 📝 **Script de build** : copie de `IcyMetadataReader.java` et `SongTitleCleaner.java`, lignes « [OK] Titre : … » et liste de tests du titre en fin de script.
- Notes cumulatives de la v1.5.6 (réveil radio Premium, nom « Radio Sphere », détection de langue).

### ⚠️ Rappel Play Store avant publication

- **Titre en cours + historique des chansons** : à mentionner dans la description de la fiche (titre gratuit, historique Premium) et dans les notes de version ; tester sur téléphone (liste en fin de script).
- Notes de version prêtes pour les 17 locales : `.lovable/release-notes-v1.6.0-playstore.txt`.
- Fiches store à créer / mettre à jour en **ukrainien, suédois, turc et polonais** si ce n'est pas encore fait.
- Récupérer `mapping.txt` après le build release.

---

## v1.5.6 — Novembre 2026 — *Identité « Radio Sphere » + détection de langue + Réveil radio Premium*

**Statut :** Envoyée sur Google Play
**Package :** `com.fhm.radiosphere` — VersionCode **30**
**Script :** `radiosphere_v1_5_6.ps1`

### Changements

- ⏰ **Réveil radio Premium** : réveil par la station de son choix même app fermée et écran éteint (`AlarmManager.setAlarmClock` + service natif dédié), montée progressive du volume, répétition par jour, snooze 5/9 min, sonnerie du téléphone en secours si la radio ne répond pas en 20 s, réarmement après redémarrage. Nouvelle carte « Réveil radio » dans les réglages sous la minuterie de sommeil, bandeau de sonnerie dans l'app, annonce dans la fenêtre des nouveautés Premium avec bouton « Régler mon réveil », ajout aux listes d'avantages Premium et au guide, 16 langues. Nouvelles autorisations : `SCHEDULE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED` (pas de déclaration Play Console). 11 tests unitaires sur la règle de calcul.
- 📝 **Script de build** : copie des 4 fichiers natifs du réveil, injection manifest + `MainActivity`, lignes de contrôle « [OK] Reveil : … » et liste de tests du réveil en fin de script.
- 🏷️ **Nom de l'application harmonisé en « Radio Sphere »** dans les 17 langues : titre de l'écran d'accueil, nom sous l'icône du téléphone, page Premium, Android Auto, partage, permissions, guide utilisateur, enregistreur, notifications, Chromecast et titre de la page web. `radiosphere.be` ne subsiste que pour le site web et l'adresse `info@radiosphere.be`.
- 🌐 **Détection de la langue de l'appareil centralisée** (`src/i18n/detectLanguage.ts`) : appliquée dès le premier lancement, gère les variantes régionales (`fr-CA`, `pt-PT`, `zh-HK`…) et retombe sur l'anglais si la langue n'est pas supportée. 7 tests unitaires dédiés.
- 📝 **Script de build corrigé** : la synchronisation du pied de page `WelcomePage` ciblait encore `RadioSphere.be vX.Y.Z` ; elle reconnaît désormais `Radio Sphere vX.Y.Z`.
- Notes cumulatives de la v1.5.5 (obscurcissement R8 réellement activé, `proguard-rules.pro` complet, `mapping.txt`) et de la v1.5.4 (filtrage de contenu renforcé, optimisation mémoire Android Auto).

### ⚠️ Rappel Play Store avant publication

- Fiches store à créer / mettre à jour en **ukrainien, suédois, turc et polonais**.
- **Nouveau nom « Radio Sphere »** à appliquer sur la fiche Play Store (titre, description courte, description longue) et dans les captures d'écran.
- **Réveil radio** : à mentionner dans la description Premium de la fiche et dans les notes de version ; tester le réveil sur téléphone (liste affichée en fin de script) avant envoi.

---

## v1.5.5 — Septembre 2026 — *Obscurcissement R8 (conformité Google Play)*

**Statut :** En préparation
**Package :** `com.fhm.radiosphere` — VersionCode **29**
**Script :** `radiosphere_v1_5_5.ps1`

### Changements

- 🔐 **Obscurcissement R8 réellement activé** : l'ancien script testait `if (-notmatch 'buildTypes')`, condition jamais vraie car Capacitor génère déjà ce bloc — l'AAB sortait donc non obfusqué (avertissement Google Play « Obscurcissement 1 % »). Le script patche désormais le bloc `release` existant (`minifyEnabled true`, `shrinkResources true`, `proguardFiles`) et affiche une vérification en console.
- 📄 **`proguard-rules.pro` complet** régénéré à chaque build (Capacitor et plugins, interfaces JavaScript WebView, ExoPlayer/Media3, Cast, Billing, In-App Review, Gson, enums, Parcelable) pour éviter les crashs post-obfuscation.
- 🗺️ **`mapping.txt`** copié à côté du projet et rappelé en fin de script, à envoyer dans la Play Console pour des rapports de plantage lisibles.
- Notes cumulatives de la v1.5.4 (filtrage de contenu renforcé, optimisation mémoire Android Auto).

---

## v1.5.4 — Août 2026 — *Filtrage de contenu renforcé (UUID + mots-clés arabes)*

**Statut :** Publié
**Package :** `com.fhm.radiosphere` — VersionCode **28**

### Changements

- 🛡️ **Pare-feu contenu renforcé** : ajout de 13 UUID Radio Browser spécifiques (Yémen, Indonésie) bloqués chirurgicalement — stations identifiées comme vrais positifs lors de l'audit de l'API.
- 🔤 **Mots-clés arabes supplémentaires** : « 21 September » (سبتمبر), « Al Jihad » (الجهاد), « Al Manar » (المنار), « Al Aqsa » (الأقصى) et leurs variantes orthographiques.
- 🎯 **Règle `nameByCountry`** : « Sam FM » / « Samaa FM » bloqués **uniquement** pour le Yémen (`YE`), évitant les faux positifs au Royaume-Uni et en Inde.
- 🧹 **Purge automatique** des découvertes hebdomadaires (`useWeeklyDiscoveries`) et filtre final natif (`nativeMediaQueue`) pour Android Auto.
- 🔍 **Script d'audit** `scripts/scan-radiobrowser.py` : scan périodique de l'API avec matching whole-word et exclusion des faux positifs connus.
- ✅ **Suite de tests portée à 85 cas** : variantes orthographiques, UUID bloqués et faux positifs UK/Inde préservés.
- Notes cumulatives de la v1.5.3 (thème Premium Obsidian Aurora, égaliseur 8 bandes, gloss genres).

---

## v1.5.3 — Août 2026 — *Thème Premium Obsidian Aurora + Égaliseur + Gloss*

**Statut :** Publié
**Package :** `com.fhm.radiosphere` — VersionCode **27**

### Changements

- 🌌 **Nouveau thème Premium "Obsidian Aurora"** : fond auroral diffus, surfaces en verre dépoli, bordures lumineuses, ombres colorées et animations fluides. Splash screen de présentation au premier démarrage après l'achat Premium.
- ✨ **Cartes "Explorer par genre" retravaillées** : effet gloss et reflets brillants en thème Premium, avec conservation des dégradés colorés existants en thème standard. Lisibilité préservée.
- 🎚️ **Égaliseur graphique 8 bandes** (Premium uniquement) : 60 Hz / 170 Hz / 310 Hz / 600 Hz / 1 kHz / 3 kHz / 6 kHz / 12 kHz. Détection CORS automatique et rechargement du flux si une station ne supporte pas le traitement audio.
- 💜 **Teinte violette subtile** appliquée au watermark du logo sur l'accueil en thème Premium.
- 🎛️ **Toggle thème dans les réglages** : bascule Standard / Premium visible uniquement par les membres Premium.
- Notes cumulatives de la v1.5.2 (filtrage de contenu multi-scripts).

---

## v1.5.2 — Août 2026 — *Filtrage de contenu multi-scripts (conformité Google Play)*

**Statut :** En préparation
**Package :** `com.fhm.radiosphere` — VersionCode **26**

### Changements

- 🛡️ **Nouveau service `src/services/contentFilter.ts`** : blocage côté client des stations liées au terrorisme et à l'extrémisme violent (Al Nour, Hezbollah, Hamas, ISIS/Daesh, Al-Qaeda, Al-Shabaab, Boko Haram, Al-Nusra / Tahrir al-Sham (HTS), Ansar al-Islam / al-Sharia, Lashkar-e-Taiba, Jaish-e-Mohammed), y compris variantes orthographiques et domaines connus.
- 🌐 **Couverture multi-scripts** : arabe, hébreu, cyrillique, grec, japonais, chinois, coréen + formes localisées (Islamiska Staten, Państwo Islamskie, État Islamique). `normalizeText` gère diacritiques, tashkeel/tatweel arabe et niqqud hébreu.
- 🔒 **Filtrage à la source** dans `RadioService` : recherche par nom, **pays**, **genre/tag**, **langue**, top votes et fallback GitHub — aucune station bloquée ne peut apparaître dans l'app.
- ⛔ **Garde-fous** : lecture refusée dans `PlayerContext.play()` (toast neutre) et purge automatique des favoris / récents au démarrage.
- ✅ Suite de tests `src/test/contentFilter.test.ts` (50+ cas) validant les variantes et l'absence de faux positifs sur les stations légitimes.
- 📝 **Rappel Play Store** : notes de version + fiches store à créer/traduire en UK / SV / TR / PL.
- Notes cumulatives de la v1.5.1 (receiver Chromecast personnalisé 65257ADB).

---

## v1.5.1 — Juin 2026 — *Réactivation du receiver Chromecast personnalisé*

**Statut :** En préparation
**Package :** `com.fhm.radiosphere` — VersionCode **25**

### Changements

- 📺 **Chromecast** : remise en service du receiver personnalisé RadioSphere (`App ID 65257ADB`) côté web (`useCast.ts`) ET natif (`CastOptionsProvider.java` + `CastPlugin.java`). Le receiver générique blanc de Google (`CC1AD845`) n'est plus utilisé — la TV affiche désormais l'habillage RadioSphere (gradient bleu/violet + logo) défini dans `public/cast-receiver.html`.
- ✅ Le script `radiosphere_v1_5_1.ps1` génère déjà `CastPlugin.java` et `CastOptionsProvider.java` avec le bon App ID — aucun risque de régression au prochain build.
- Notes cumulatives de la v1.5.0 (4 nouvelles langues UK/SV/TR/PL, 16 langues au total).

---


## v1.5.0 — Juin 2026 — *4 nouvelles langues : UK / SV / TR / PL*

**Statut :** En préparation
**Package :** `com.fhm.radiosphere` — VersionCode **24**

### Changements

- 🌍 Ajout de l'**Ukrainien** (uk), du **Suédois** (sv), du **Turc** (tr) et du **Polonais** (pl). Dictionnaires complets (~286 clés chacun), détection auto selon la langue système. **Total : 16 langues**.
- 📝 **Rappel Play Store** : créer les fiches store en UK / SV / TR / PL et traduire les notes de version avant publication.
- Notes cumulatives de la v1.4.5 (modale feedback 5h + UI Hiro).

---

## v1.4.5 — Juin 2026 — *Feedback modales 5h + UI Hiro*

**Statut :** Cumulé dans v1.5.0
**Package :** `com.fhm.radiosphere` — VersionCode **23** (non publié)

### Changements

- Nouvelle modale de feedback après 5 heures d'écoute (FiveHourFeedbackModal).
- Redesign de la modale de feedback 30 jours avec Hiro et couleurs du thème.
- Bouton "Notez-nous" des modales de feedback aux couleurs du thème (gradient bleu-violet).
- Notes cumulatives de la v1.4.4.

---

## v1.4.0 — Mai 2026 — *Version incrémentée pour déploiement Google Play*

**Statut :** En préparation
**Package :** `com.fhm.radiosphere` — VersionCode **18**

### Changements

- 🔄 Incrément de version obligatoire pour nouvel upload sur Google Play Console (versionCode 18).
- 📝 Reprise cumulative de tous les correctifs et améliorations de la série v1.3.x.

---

## v1.3.4 — Mai 2026 — *UI : Shiba Royal et modale de mise à jour redesignée*

**Statut :** En préparation
**Package :** `com.fhm.radiosphere` — VersionCode **17**

### Changements

- 🎨 Remplacement des icônes couronnes Premium par le Shiba Royal dans la page Réglages et le Mode d'emploi
- ✨ Redesign de la modale de mise à jour (UpdateModal) avec illustration Shiba OK et bouton aux couleurs du thème
- 🐛 **FIX critique Android Auto** : le script de build PowerShell embarquait une copie obsolète de `RadioBrowserService.java` et `RadioAutoPlugin.java` qui écrasait à chaque build les sources corrigées d'`android-auto/`. Conséquences observées en voiture (toutes corrigées) :
  - Menu AA affichait toujours "Top Stations" en tête au lieu de Favoris → Récents → Découvertes.
  - Next/Previous au volant naviguait dans cette liste fantôme « Top Stations » tant qu'on n'entrait pas dans Favoris (la file `playbackQueue` n'était jamais ré-ancrée sur les favoris).
  - À la déconnexion BT/USB du véhicule, la lecture redémarrait sur le téléphone (`AUDIO_BECOMING_NOISY` n'était pas relayé à JS, donc `PlayerContext` ne coupait pas vraiment l'audio).
- ✅ Le script copie désormais directement `android-auto/RadioBrowserService.java` et `android-auto/RadioAutoPlugin.java` — fini les divergences entre source et build.

---

## v1.3.3 — Mai 2026 — *Correctif build In-App Review + Android Auto Next/Prev au démarrage*

**Statut :** Prêt pour build AAB (non publié — itérations cumulées sur la même version)
**Package :** `com.fhm.radiosphere` — VersionCode **15**

### Corrections — Build In-App Review
- 🐛 Build AAB échouait sur `InAppReviewPlugin.java` : `package com.google.android.play.core.tasks does not exist`.
- 🔧 Cause : depuis `com.google.android.play:review:2.x`, la classe `Task` provient de **Google Play Services Tasks** (`com.google.android.gms.tasks.Task`), plus de l'ancien package `com.google.android.play.core.tasks`.
- ✅ Fix : remplacement de l'import dans `android-auto/InAppReviewPlugin.java`. Aucune autre logique modifiée.
- 📝 Doc `README-IN-APP-REVIEW.md` mise à jour avec un avertissement explicite.

### Corrections — Android Auto Next/Prev au démarrage véhicule
- 🐛 Au démarrage du véhicule, les touches Suivant/Précédent du volant naviguaient dans une liste périmée (ancien Top Stations ou liste de browsing) au lieu des Favoris.
- 🔧 Cause : le mode "miroir" (lecture relancée par la WebView au démarrage) court-circuitait `playStation()` et donc `updatePlaybackQueueFor()`, laissant `playbackQueue` vide ou stale.
- ✅ Fix : ajout de `seedPlaybackQueueFromFavorites()` dans `RadioBrowserService`, appelé à chaque `ACTION_UPDATE` du mode miroir et défensivement dans `onSkipToNext/Previous`. La file de lecture s'aligne désormais toujours sur les Favoris au démarrage.
- ✅ Mode miroir expose désormais aussi `ACTION_SKIP_TO_NEXT/PREVIOUS` dans la `MediaSession` (auparavant seulement Play/Pause/Stop).
- ✅ `RadioAutoPlugin.notifyPlaybackState` transmet désormais `station_id`, `stream_url`, `country` et `tags` au service pour permettre le matching dans Favoris.

### Comportement attendu Next/Prev au volant
| Situation | Comportement |
|---|---|
| Démarrage véhicule, dernière station = un favori | Navigue dans Favoris à partir de cette station |
| Démarrage véhicule, dernière station hors Favoris | Saute au 1er favori (Next) / dernier (Prev) |
| Aucun favori | No-op sûr (reste sur la station) |
| Lancé depuis menu Favoris à l'écran | Inchangé (déjà OK avant) |

---



## v1.1.3 — 10 mars 2026 — *Correctifs écran de verrouillage, double-clic pause, redémarrage auto, service zombie*

**Statut :** En préparation
**Package :** `com.fhm.radiosphere`
**Plateforme :** Android (Capacitor)

### Corrections

#### Boutons Next/Previous sur l'écran de verrouillage et dynamic content
- 🐛 Les boutons avant/arrière et précédent/suivant apparaissaient sur le dynamic content et l'écran de verrouillage
- 🔧 Cause : `updatePlaybackState()` déclarait `ACTION_SKIP_TO_NEXT | ACTION_SKIP_TO_PREVIOUS`, ce qui signalait à Android que l'app supportait le skip
- ✅ Fix : retrait de ces deux flags dans `updatePlaybackState()` — seuls Play, Pause, Stop et PlayPause restent

#### Double-clic nécessaire pour mettre en pause (écran de verrouillage / dynamic content)
- 🐛 Le bouton pause nécessitait 2 appuis depuis l'écran de verrouillage
- 🔧 Cause : `onPlay()` appelait directement `player.play()` sur l'ExoPlayer natif, et `onPause()` ne prévenait pas le JS — les deux lecteurs étaient désynchronisés
- ✅ Fix : `onPlay()` ne lance plus `player.play()` et envoie un broadcast `TOGGLE_PLAYBACK` au JS ; `onPause()` envoie aussi le broadcast pour synchroniser l'état

#### Station redémarre après mise en arrière-plan (2-3 secondes)
- 🐛 Après une pause manuelle, réduire l'app provoquait un redémarrage automatique
- 🔧 Cause : `AUDIOFOCUS_GAIN` dans `audioFocusChangeListener` appelait `player.play()`, relançant l'ExoPlayer natif
- ✅ Fix : `AUDIOFOCUS_GAIN` ne fait plus que restaurer le volume (`player.setVolume(1.0f)`)

#### Service zombie après fermeture de l'app
- 🐛 Le service `RadioBrowserService` survivait après la fermeture de l'app
- 🔧 Cause : `ACTION_STOP` faisait seulement `stopForeground(true)` sans terminer le service
- ✅ Fix : `ACTION_STOP` appelle désormais `forceResetPlayerForSwitch()` + `stopSelf()`

### Améliorations

#### Nouvelle méthode `stopService` dans RadioAutoPlugin
- Permet au JS d'envoyer `ACTION_STOP` au service natif pour un arrêt propre

#### Notification miroir unifiée
- `updateMirrorNotification()` utilise maintenant `updatePlaybackState(state)` au lieu de construire un `PlaybackStateCompat` en ligne, garantissant la cohérence des actions déclarées

#### Script PS1 : lancement automatique
- `npx cap open android` est maintenant exécuté automatiquement en fin de script

### Fichiers modifiés (dans le PS1)
- `RadioBrowserService.java` — 4 correctifs natifs
- `RadioAutoPlugin.java` — ajout `stopService()`

### Fichiers modifiés (dans le repo)
- `radiosphere_v1_1_0.ps1` — v1.1.3
- `src/plugins/RadioAutoPlugin.ts` — interface `stopService`
- `android-auto/RadioAutoPlugin.java` — référence mise à jour
- `VERSIONS.md` — documentation v1.1.3

---

## v1.1.3 — 9 mars 2026 — *Fix double-clic pause, redémarrage auto, boutons navigation*

**Statut :** En préparation
**Package :** `com.fhm.radiosphere`
**Plateforme :** Android (Capacitor)

### Corrections

#### Double-clic nécessaire pour mettre en pause (écran de verrouillage / dynamic content)
- 🐛 Le bouton pause nécessitait 2 appuis lors de la bascule entre contenu dynamique et l'app
- 🔧 Cause : `keepAlive` (visibilitychange) et les handlers `stalled`/`ended` relançaient la lecture avant que la pause ne soit prise en compte
- ✅ Fix : ajout d'un `pausedAtRef` (timestamp) enregistré à chaque pause intentionnelle ; `keepAlive`, `handleStalled` et `handleEnded` ignorent les relances si une pause a eu lieu dans les 2-3 dernières secondes

#### Station redémarre après mise en arrière-plan
- 🐛 Après une pause manuelle, réduire/ramener l'app provoquait un redémarrage automatique 2-3s plus tard
- 🔧 Cause : les timers de retry (`stalled`/`ended`) et `keepAlive` ne tenaient pas compte d'une pause récente
- ✅ Fix : garde `pausedAtRef` dans `keepAlive` (2s), `handleStalled` (3s) et `handleEnded` (3s) + double vérification dans les callbacks de retry

#### Boutons de navigation inutiles sur le lecteur de l'écran de verrouillage
- 🐛 Les boutons avant/arrière et précédent/suivant apparaissaient sur le dynamic content et l'écran de verrouillage
- 🔧 Cause : `seekbackward`/`seekforward` avaient un handler `noop` qui activait les boutons ; `previoustrack`/`nexttrack` n'étaient pas désactivés
- ✅ Fix : tous les handlers inutiles (`seekbackward`, `seekforward`, `previoustrack`, `nexttrack`) passés à `null` pour les masquer

### Fichiers modifiés
- `src/contexts/PlayerContext.tsx` — pausedAtRef, gardes keepAlive/stalled/ended, handlers MediaSession null

---

## v1.1.2 — 9 mars 2026 — *Correctif écran de verrouillage + nettoyage artwork*

**Statut :** En préparation
**Package :** `com.fhm.radiosphere`
**Plateforme :** Android (Capacitor)

### Corrections

#### Mini-player / contenu dynamique disparu sur écran de verrouillage
- 🐛 Les contrôles de l'écran de verrouillage disparaissaient après une interaction play/pause via la notification native
- 🔧 Cause : `handlePlay` et `handlePause` (callbacks MediaSession + notification native `mediaToggle`) ne mettaient pas à jour `navigator.mediaSession.playbackState` ni ne rafraîchissaient le `MediaMetadata` via `updateMediaSession()`
- ✅ Fix : ajout explicite de `navigator.mediaSession.playbackState` et appel à `updateMediaSession()` dans les deux handlers

### Nettoyage

#### Suppression complète du cache artwork
- 🗑️ Suppression du hook `useArtworkCache.ts` (scan artwork, remplacement basse qualité)
- 🗑️ Suppression de `updateFavorite` dans `useFavorites.ts` et `FavoritesContext.tsx`
- 🗑️ Suppression du toggle "Remplacer les artworks basse qualité" dans `SettingsPage.tsx`
- 🗑️ Suppression des clés i18n `settings.replaceLowQuality` et `settings.replaceLowQualityDesc` (5 langues)
- `SmartArtwork.tsx` simplifié : URL directe + fallback `onError` sur placeholder

#### Nettoyage i18n
- 🗑️ Suppression des clés i18n orphelines `favorites.purgeArtworkCache` (5 langues)

### Fichiers modifiés
- `src/contexts/PlayerContext.tsx` — correctif MediaSession
- `src/components/SmartArtwork.tsx` — simplification
- `src/pages/SettingsPage.tsx` — suppression toggle artwork
- `src/contexts/FavoritesContext.tsx` — suppression `updateFavorite`
- `src/hooks/useFavorites.ts` — suppression `updateFavorite`
- `src/i18n/translations.ts` — suppression clés obsolètes

### Fichiers supprimés
- `src/hooks/useArtworkCache.ts`

---

## v1.1.1 — 7 mars 2026 — *Fix pause & auto-restart*

**Statut :** En préparation
**Package :** `com.fhm.radiosphere`
**Plateforme :** Android (Capacitor)

### Corrections

#### Bouton pause non réactif sur contenu dynamique
- 🐛 Le bouton pause nécessitait 2 appuis lors de la bascule entre contenu dynamique et l'app
- 🔧 Cause : `isPlayingRef` était mis à jour de façon asynchrone via `useEffect`, créant une fenêtre de race condition où le handler `keepAlive` relançait la lecture
- ✅ Fix : mise à jour synchrone de `isPlayingRef.current` dans `handlePlay`, `handlePause`, `togglePlay` et `reloadStream`

#### Station se relance après mise en arrière-plan
- 🐛 Après une pause manuelle, réduire l'app provoquait un redémarrage automatique de la station quelques secondes plus tard
- 🔧 Cause : le listener `keepAlive` se déclenchait sur les événements `blur`/`visibilitychange` et relançait `audio.play()` car le ref était encore à `true`
- ✅ Fix : suppression des listeners `blur` et `focus`, `keepAlive` ne reprend la lecture que lors du retour au premier plan (`visibilityState === 'visible'`)

### Fichier modifié
- `src/contexts/PlayerContext.tsx`

---

## v1.1.0 — 7 mars 2026 — *Google Play Billing + Fin période de test*

**Statut :** En préparation
**Package :** `com.fhm.radiosphere`
**Plateforme :** Android (Capacitor)

### Changements

#### Google Play Billing
- 💳 Intégration Google Play Billing Library 6.1.0 (achat unique "Premium Lifetime" à 9,99€)
- 🔄 Bouton "Restaurer les achats" fonctionnel (page Premium + Réglages)
- 🔐 `PremiumContext` vérifie le statut d'achat réel au démarrage via `BillingPlugin`
- 🌐 Fallback web : mode mot de passe conservé pour le debug en preview Lovable
- ⏱️ Indicateur de chargement pendant la vérification du statut d'achat

#### Fin de la période de test
- `isPremium` n'est plus initialisé à `true` par défaut
- Les fonctionnalités Premium sont verrouillées jusqu'à achat réel ou restauration

#### Nouveau plugin natif
- `BillingPlugin.java` : `queryPurchases()`, `purchasePremium()`, `restorePurchases()`
- Acknowledge automatique des achats (requis Google Play)
- Produit in-app : `premium_lifetime` (type INAPP, achat unique)

#### Script de build
- Nouveau `radiosphere_v1_1_0.ps1` avec :
  - Dossier de destination `radiosphere-1.1.0` (remplace `remix-of-radio-sphere`)
  - Dépendance Gradle `com.android.billingclient:billing:6.1.0`
  - Génération de `BillingPlugin.java`
  - Enregistrement dans `MainActivity.java`

#### UI
- `PremiumPage` : bouton unique "Achat unique — 9,99€" (plus de monthly/yearly)
- `SettingsPage` : version affichée `v1.1`

### Configuration Play Console requise

1. **Produits internes** → Créer un produit géré :
   - ID : `premium_lifetime`
   - Type : Achat unique
   - Prix : 9,99€
   - Description : "Accès Premium à vie — toutes les fonctionnalités"

---

## v1.0.0 — 7 mars 2026 — *Première release Google Play*

**Statut :** En cours d'examen sur Google Play
**Package :** `com.fhm.radiosphere`
**Plateforme :** Android (Capacitor)

### Résumé

RadioSphere est une application de radio en streaming qui permet d'écouter des milliers de stations du monde entier via l'API Radio Browser. L'app propose une expérience immersive avec un lecteur plein écran, un visualiseur audio, la gestion des favoris, un historique d'écoute, et des fonctionnalités premium comme Android Auto, Chromecast et un Sleep Timer.

### Fonctionnalités

#### Core
- 🎵 Lecture radio en streaming (API Radio Browser — 30 000+ stations)
- 🔍 Recherche avancée multi-filtres (nom, genre, pays, langue)
- ❤️ Favoris avec stockage local persistant
- 🕐 Historique des stations récemment écoutées
- 🌍 Interface multilingue (FR, EN, ES, DE, JA)
- 🎨 Thème sombre natif
- 🏠 Page d'accueil avec Top Stations, découvertes hebdomadaires, récents et favoris

#### Lecteur
- MiniPlayer avec défilement marquee à vitesse constante (40px/s)
- FullScreenPlayer avec visualiseur audio animé
- Tags cliquables (lancement de recherche filtrée)
- Contrôle du volume
- Indicateur de buffering en temps réel
- Partage de station

#### Premium
- 🚗 Android Auto (browse tree, recherche vocale, ExoPlayer natif, navigation next/previous)
- 📺 Chromecast (Google Cast SDK natif, Default Media Receiver)
- 💤 Sleep Timer (15 min à 2h, décompte temps réel)
- 📖 Mode d'emploi intégré (UserGuideModal)

#### Android natif
- Notification MediaStyle (contrôles play/pause/stop sur écran de verrouillage)
- Gestion AudioFocus (pause automatique lors d'appels)
- Foreground Service pour lecture en arrière-plan
- Bouton retour natif avec dialogue de confirmation de sortie

### Technologies

| Catégorie | Technologie |
|-----------|-------------|
| Framework | React 18 + TypeScript |
| Build | Vite 5 |
| UI | Tailwind CSS 3 + shadcn/ui + Radix UI |
| État | React Context (Player, Favorites, Language, Premium, SleepTimer) |
| Cache API | TanStack React Query 5 |
| Routing | React Router DOM 6 |
| Natif | Capacitor 8 (Android) |
| Audio Android | ExoPlayer (Android Auto) |
| Cast | Google Cast SDK (Chromecast) |
| Billing | Google Play Billing Library 6.1.0 (v1.1.0+) |
| Icônes | Lucide React + Iconify |
| Animations | CSS Keyframes + Audio Visualizer canvas |

---

*Les versions suivantes seront documentées ici au fil des mises à jour.*