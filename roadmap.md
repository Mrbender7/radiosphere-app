# Roadmap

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
- [ ] Phase 0 : titre court qui clignote dans le lecteur plein écran
- [ ] Phase 1 : installable sur TV (manifest, bannière, détection native)
- [ ] Phase 2 : navigation à la télécommande
- [ ] Phase 3 : interface Salon
- [ ] Phase 4 : fonctions masquées ou adaptées sur TV
- [ ] Phase 5 : script de build, tests, documentation
