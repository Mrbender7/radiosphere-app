# Renommage : « RadioSphere.be » / « RadioSphere » -> « Radio Sphere »

## Objectif
Partout où l'utilisateur voit le nom de l'app, afficher **Radio Sphere** (avec espace, sans « .be »), dans les 17 langues. Conserver `radiosphere.be` uniquement pour le site web (liens, URL) et l'adresse `info@radiosphere.be`.

## Ce qui change (visible par l'utilisateur)
1. **Traductions des 17 langues** (~175 mentions) : titres Premium (« Radio Sphere Premium »), Android Auto, message de sortie, partage, permissions, guide, enregistreur (« Mon enregistrement Radio Sphere »), thème Obsidian Aurora, modales d'avis, etc. Y compris écritures non latines (arabe, japonais, chinois, ukrainien…) : le nom de marque reste « Radio Sphere » en caractères latins.
2. **Textes en dur dans les écrans** : page d'accueil, bienvenue, réglages, recherche, bibliothèque, 404, lecteur plein écran, modales Premium / avis 30 jours / 5 h, logo, boutons partage/notation.
3. **Notification, Android Auto, Chromecast** : nom affiché dans la notification de lecture, l'écran voiture et le receveur Cast.
4. **Nom de l'app sur le téléphone** (icône) : `app_name` injecté par le script PS1 -> « Radio Sphere ».
5. **Page web / SEO** : `<title>`, description, og:title, données structurées -> « Radio Sphere ».

## Ce qui ne change PAS
- Liens `https://radiosphere.be/...`, politique de confidentialité, `info@radiosphere.be`.
- Phrases qui citent explicitement le site (« Visitez radiosphere.be »).
- Identifiants techniques : package `com.fhm.radiosphere`, clés de stockage, ID Chromecast, nom du dossier d'enregistrement `Documents/RadioSphere/` (le changer casserait l'accès aux anciens fichiers) — seul le texte affiché change si besoin.
- Pas de bump de version sans ta confirmation.

## Détails techniques
- Remplacement ciblé : `RadioSphere.be` -> `Radio Sphere` et `RadioSphere` (texte affiché) -> `Radio Sphere`, en excluant URLs, e-mails, noms de composants/fichiers/classes/clés localStorage/tags de log.
- Fichiers : `src/i18n/translations.ts`, pages/composants listés, `android-auto/*.java` (chaînes affichées uniquement), `public/cast-receiver.html`, `index.html`, `radiosphere_v1_5_5.ps1` (app_name).
- Mise à jour mémoire : nom officiel = « Radio Sphere » ; `about.md` ajusté.
- Vérification : recherche finale des occurrences restantes de `RadioSphere.be` hors URL/e-mail, tests existants relancés.
