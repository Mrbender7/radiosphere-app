# Roadmap

## Demandes actuelles
- [x] Préparer 1.8.7 (50) : fichier R8 optimisé garanti, cache natif libéré sur demande mémoire, script 1.8.6 archivé intact, versions et 17 notes synchronisées ; 266 tests, syntaxe PS1, 4 fixtures Gradle et bienvenue vérifiés
- [ ] Valider 1.8.7 sur Android (lecture, Cast, achats, Android Auto), puis pourcentages R8 du nouvel AAB — attend compilation Windows et essai de Franck ; aucun upload immédiat prévu
- [x] 24 visuels Play Store 1.8.6 en anglais (téléphone, tablettes 7" et 10", Google TV) avec les nouveaux écrans et 18 radios autorisées, sans Disney/Dpark/anime ; gabarit enregistré dans `scripts/store-screenshots/` (une commande, une langue par fichier de textes)
- [ ] Visuels Play Store dans les autres langues — plus tard, à la demande de Franck
- [x] Séparer l’enregistrement du tampon glissant, préserver le début et proposer la sauvegarde après arrêt automatique ; 260 tests et sauvegarde web simulée validés, version inchangée
- [ ] Confirmer un enregistrement long sur téléphone, écran éteint — attend compilation et essai de Franck
- [x] Limites Premium confirmées par Franck : conserver 5 min de retour arrière / 30 min d’enregistrement, sans extension pour cette correction
- [x] Fiche infos Radio Browser depuis le « i » du plein écran, modale égaliseur opaque standard/Premium, version 1.8.6 (49), 17 notes Google Play ; 254 tests, syntaxe PS1 et aperçu téléphone/bureau/TV validés
- [ ] Confirmer la 1.8.6 sur Android réel (modales et Retour, égaliseur et nouveaux boutons) — attend compilation Windows et essai de Franck
- [x] Nouveaux visuels Lecture/Pause et Égaliseur dans les deux lecteurs ; aucun contour noir ajouté, halos synchronisés même après démarrage décalé du buffer ; aperçu téléphone et 251 tests validés, version inchangée
- [x] Remplacer le logo des stations sans artwork par la sphère ronde à bords transparents : app, TV, Android Auto, notifications, widget, Chromecast et bureau ; aperçu et tests validés, version inchangée
- [x] Contrôler et nettoyer `radiosphere_v1_8_5.ps1` (historique retiré, conservé dans `VERSIONS.md`), archiver 1.8.2 à 1.8.4 : seul le script actif reste à la racine, règle vérifiée par un test ; version inchangée
- [x] Préparer la 1.8.5 (48) : rotation continue des bobines de la cassette, correction des flashs TimeBack/lecteur plein écran, nouveau PS1, bienvenue et métadonnées synchronisées, notes 17 locales
- [x] Préparer la 1.8.4 (47) : nouveau PS1, bienvenue et métadonnées vérifiées dans l’aperçu, notes 17 locales (227 caractères maximum), documentation, 244 tests réussis
- [x] Refaire la cassette de la TimeBack Machine avec un visuel détaillé et un bandeau grand public ; aperçu téléphone/tablette/TV/RTL et états Standard/Premium vérifiés, 244 tests réussis, version inchangée
- [x] 24 visuels Play Store en anglais sur le modèle Collection Sphere (6 téléphone, 6 tablette 7", 6 tablette 10", 6 Android TV), un ZIP par catégorie, avec des radios aux visuels soignés (DPark Main Stream, Radio Disney Paris…)
- [x] Archiver dans `archives/` tous les PS1 de version antérieurs à 1.8.2, sans modifier leur contenu ; conserver 1.8.2 et 1.8.3 à la racine
- [x] Ajouter un halo bleu-violet aux bords masqués des deux rangées de filtres des favoris, sans changer leur ligne unique ni leur balayage ; aperçu mobile/tablette/Premium/RTL/TV et 244 tests validés
- [x] Fournir le prompt de report du nouvel artwork Chromecast dans RadioSphere SITE
- [x] Remplacer l’artwork de secours par la sphère simplifiée recadrée : app, TV, Android Auto, notifications, widget, Chromecast et bureau ; aperçu et 238 tests validés
- [x] Préparer la 1.8.3 (46) : nouveau PS1, bienvenue, métadonnées, notes 17 langues, documentation et vérifications
- [ ] Confirmer les rendus Android Auto, notifications, widget et Chromecast réel — attend le build de Franck
- [ ] Reporter le récepteur mis à jour dans RadioSphere SITE et le déployer sur radiosphere.be — projet distinct
- [x] Corriger le relais à froid du widget Lecture sans réveil automatique ni nouvelle permission ; tests de reprise/pause et de montage validés
- [x] Préparer la 1.8.2 (45), PS1, bienvenue et notes Google Play dans les 17 langues (maximum 259 caractères)
- [x] 233 tests, syntaxe des deux fichiers Java, bienvenue 1.8.2 et favoris téléphone/TV vérifiés ; build web OK
- [ ] Confirmer le démarrage à froid du widget Lecture sur Android avec la 1.8.2 — attend compilation et test du téléphone de Franck
- [x] Favoris : A-Z ouvert par défaut, commandes « Tout ouvrir / Tout fermer » pour les quatre classements ; aperçu mobile/TV et 225 tests validés
- [x] Favoris : quatre classements (A-Z, pays, genre, collection Premium) avec sections dépliables (A-Z ouvert par défaut, autres modes refermés) ; 220 tests et parcours téléphone/TV vérifiés
- [x] Widget Lecture : état, logo, Lecture/Pause et reprise à froid reconnectés au lecteur Android
- [x] Widget Réveil Premium : heure, jours, station, activation/désactivation et synchronisation avec l’app
- [x] Version 1.8.1 (44) : nouveau PS1, bienvenue, métadonnées, annonce Premium, notes 17 langues et documentation
- [x] 207 tests, version et ouverture de la carte Réveil vérifiées dans l’aperçu, build web sans erreur
- [ ] Validation des deux widgets sur téléphone après le build Windows de Franck : lecture à chaud/à froid, alarme, Premium, permission et redémarrage
- [x] Favoris : focus initial sur la fenêtre, saisie et enregistrement vérifiés dans l’aperçu ; focus TV inchangé, 43 tests passent
- [x] Version 1.8.0 (43) confirmée puis envoyée sur Google Play : nouveau PS1, bienvenue et métadonnées synchronisées, tests
- [x] Capture BBC : animation MP4 de 5 secondes, cadrage conservé, enregistrée à côté de l’image et images contrôlées
- [ ] Vérification du clavier réel sur téléphone Android — nécessite le build Windows de Franck

## Version 1.7.9 (42) — Podcast Sphere et favoris
- [x] Encart replay / podcast (favoris et lecteur plein écran), recherche iTunes avec cache 7 jours, règles testées, 16 langues
- [x] Liste des favoris qui reste en place après « Modifier le favori », vérifié dans l'aperçu
- [x] Nouveau PS1 1.7.9 (42), versions synchronisées dont la page de bienvenue, notes Play Store 17 locales, documentation
- [ ] Ouverture directe du podcast — nécessite la mise à jour de Podcast Sphere (prompt fourni à Franck) ; d'ici là le bouton ouvre la fiche Google Play
- [ ] Essai sur téléphone — nécessite le build Windows de Franck

## Version 1.7.8 (41) — Android Auto : reprise au démarrage et volant
- [x] Lecture réelle de la dernière station, commandes traitées par la voiture, suivant/précédent avec repli sur les récents, règle testée
- [x] Nouveau PS1 1.7.8 (41), versions synchronisées, notes Play Store 17 locales, documentation
- [ ] Essai en voiture ou au Desktop Head Unit — nécessite le build Windows de Franck

## Version 1.7.7 (40) — clavier Google TV sans message technique
- [x] Messages de diagnostic du clavier supprimés, ouverture et logs conservés ; 40 tests et saisie dans l’aperçu TV vérifiés
- [x] Nouveau PS1 1.7.7 (40) et versions synchronisées, script 1.7.6 intact

## Version 1.7.6 (39) — localisation et égaliseur
- [x] Localisation précise retirée (manifest, Chromecast), égaliseur éteint au lancement, tests
- [x] Nouveau PS1, versions synchronisées, notes Play Store 17 locales, documentation
- [ ] Chromecast sur un téléphone Android 13+ et vérification Play Console — nécessite le build Windows de Franck

## Version 1.7.5 (38) — clavier Google TV
- [x] OK reconnu par la page et relayé par Android, fenêtre de saisie fiabilisée, échec affiché avec un code
- [x] Nouveau PS1, versions synchronisées, notes Play Store 17 locales, tests
- [x] Clavier confirmé fonctionnel sur le téléviseur par Franck ; faux diagnostic au premier démarrage corrigé en 1.7.7

## Version 1.7.4 (37) — test interne
- [x] Nouveau PS1, médias inclus localement, versions synchronisées et notes Play Store 17 locales
- [x] Versions et téléchargement des médias vérifiés ; 7 tests ciblés réussis
- [ ] AAB et tests Android / Peaq PGS4000 — nécessite le build Windows de Franck

## Animation du lecteur plein écran
- [x] Vidéo fournie recadrée en carré, personnage entier, image fixe assortie et médias CDN
- [x] Espace actuel conservé et synchronisation lecture/pause sans retour à zéro
- [x] Test de synchronisation et vérification dans l’aperçu téléphone, tablette et TV : carré 99 px, lecture/pause/reprise et réouverture
- [ ] Validation Android / Peaq PGS4000 — nécessite le prochain build sur appareil

## Ajustements 1.6.1 (32)
- [x] Défilement discret des chansons dans les deux lecteurs, réduction des animations et RTL
- [x] En-tête des réglages : Radio Sphere sur une ligne, sous-titre aligné aux cartes
- [x] Vérification statique de la transmission des titres Android Auto (animation gérée par le véhicule ; limite de nettoyage existante 150 caractères conservée)
- [x] Version, nouveau PS1, notes Play Store 17 locales et documentation
- [x] Vérification mobile dans l’aperçu : lecture audio locale, titres simulés, courts/longs, gratuit/Premium, RTL, texte agrandi ; tests existants réussis
- [ ] Validation téléphone / Android Auto / AAB — nécessite le build Windows et un véhicule compatible

## Réveil radio Premium
- [x] Règle de calcul, partie Android, carte des réglages, bandeau de sonnerie, annonce Premium, 16 langues, guide, script de build
- [ ] Test sur téléphone après build (app fermée, écran éteint, mode avion, redémarrage, snooze, Redmi) — attend le build de Franck ; le code Android n'a pas pu être compilé ni exécuté ici

## Titre en cours + historique des chansons
- [x] Règle de nettoyage du titre + tests
- [x] Lecture du titre côté Android (IcyMetadataReader, SongTitleCleaner, service, Android Auto)
- [x] Notification / écran de verrouillage
- [x] Mini lecteur et plein écran
- [x] Historique Premium + interrupteur des réglages
- [x] Annonces Premium, guide, 16 langues
- [x] Script de build, about.md, VERSIONS.md, AGENTS.md
- [x] Vérification dans l'aperçu
- [ ] Test sur téléphone après build (titre, notification, écran verrouillé, Android Auto) — attend le build de Franck ; RadioBrowserService modifié non compilé ici
- [x] Passage en 1.6.0 (31) : nouveau script, version.json, UpdateModal, VERSIONS.md, notes Play Store 17 locales

## Google TV (plan du 30/11/2026, repère de retour : f611aa1 / 1.6.1 (32))
- [x] Phase 0 : titre court qui clignote dans le lecteur plein écran
- [x] Phase 1 : manifest (LEANBACK_LAUNCHER, bannière, matériel facultatif), détection native, bannière 320x180 + 1280x720
- [x] Phase 2 : navigation à la télécommande (flèches, OK, Retour, listes déroulantes), tout atteignable sur chaque écran dans l'aperçu
- [x] Phase 3 : interface Salon (menu latéral, lecteur paysage, TimeBack compacte)
- [x] Phase 4 : fonctions masquées ou adaptées sur TV
- [x] Phase 5 : script 1.7.0 (33), version.json, UpdateModal, notes Play Store 17 locales, tests, about.md, VERSIONS.md, AGENTS.md
- [ ] Guide utilisateur : paragraphe Google TV dans les 16 langues — non fait, à décider avec Franck
- [ ] Validation réelle — attend le build de Franck : téléphone inchangé, émulateur Google TV, vraie TV (son, titres, touches Lecture/Pause, achat Premium, fenêtres « Notez-nous » et mise à jour), code Android et PS1 non exécutés ici
- [ ] Play Console — action de Franck : ajouter le facteur de forme Android TV, bannière 1280x720, capture 1920x1080

## Google TV : finitions 1.7.1 (34)
- [x] Clavier fermé tant que OK n'est pas pressé, mini-lecteur sans boutons, surbrillance entière, contenu de la page avant le mini-lecteur, écran libre pour l'économiseur de la TV
- [x] Script 1.7.1 (34), version.json, UpdateModal, VERSIONS.md, notes Play Store 17 locales, tests
- [ ] Validation sur le téléviseur — attend le build de Franck : clavier Google TV sur OK, économiseur d'écran pendant la lecture (le son doit continuer)

## Google TV : télécommande 1.7.2 (35)
- [x] Clavier demandé à Android sur OK, cœur et trois points à la flèche droite, mini-lecteur en bout de ligne, catégories de l'accueil sélectionnables
- [x] Script 1.7.2 (35), version.json, UpdateModal, VERSIONS.md, notes Play Store 17 locales, tests
- [x] Test sur le Peaq PGS4000 : le clavier ne s'ouvre dans aucun champ → remplacé en 1.7.3

## Finitions 1.7.2 (35) : égaliseur, réglages TV, images
- [x] Égaliseur : attend la première station, ne se bloque plus, messages en 16 langues, test
- [x] Réglages TV : options des menus repliés ignorées par la télécommande, test
- [x] Images allégées et préchargées (bouton TimeBack, image de remplacement, logos favoris et récents)
- [x] VERSIONS.md, notes Play Store 1.7.2, about.md
- [ ] Validation sur le téléviseur — attend le build de Franck : égaliseur au lancement, rapidité des images
- [ ] Station sans autorisation de traitement du son quand l'égaliseur tourne déjà : comportement à confirmer sur appareil (risque : la station ne démarre pas) — une correction demanderait un second lecteur audio, à décider avec Franck
- [x] Page de bienvenue TV : encarts retirés, « Commencer » sélectionné d'emblée, navigation vérifiée dans l'aperçu

## Google TV : saisie de texte 1.7.3 (36)
- [x] Fenêtre de saisie Android sur OK (`promptText`), texte recopié dans le champ, règle testée
- [x] Script 1.7.3 (36), version.json, UpdateModal, WelcomePage, VERSIONS.md, about.md, notes Play Store 17 locales
- [ ] Validation sur le téléviseur — attend le build de Franck : fenêtre et clavier dans la recherche, les filtres, la minuterie et le nom d'une collection
