# 🌍 Radio Sphere

<p align="center">
  <strong>Lecteur radio mondial moderne, fluide et immersif pour Android, Google TV & Web</strong><br>
  <em>Accès direct à plus de 50 000 stations internationales via radio-browser.info, sans intermédiaire, avec reprise intelligente et intégrations connectées.</em>
</p>

<p align="center">
  <a href="https://radiosphere.be"><img src="https://img.shields.io/badge/Site_Web-radiosphere.be-00D4FF?style=flat-square&logo=google-chrome&logoColor=white" alt="Site Web"></a>
  <a href="https://play.google.com/store/apps/details?id=com.fhm.radiosphere"><img src="https://img.shields.io/badge/Google_Play-com.fhm.radiosphere-34A853?style=flat-square&logo=google-play&logoColor=white" alt="Google Play"></a>
  <img src="https://img.shields.io/badge/Version-1.8.3_(46)-blue?style=flat-square" alt="Version 1.8.3 (46)">
  <img src="https://img.shields.io/badge/Android-Target_SDK_35-3DDC84?style=flat-square&logo=android&logoColor=white" alt="Android SDK 35">
  <img src="https://img.shields.io/badge/Google_TV-Supporté-4285F4?style=flat-square&logo=android&logoColor=white" alt="Google TV">
  <img src="https://img.shields.io/badge/Capacitor-v8-119EFF?style=flat-square&logo=capacitor&logoColor=white" alt="Capacitor 8">
  <img src="https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 18">
  <img src="https://img.shields.io/badge/Langues-17_locales-blueviolet?style=flat-square" alt="17 Langues">
</p>

---

## ✨ À propos

**Radio Sphere** est une application audio pensée pour voyager à travers les ondes du monde entier avec une fidélité acoustique optimale et une ergonomie soignée. Faisant partie intégrante de l'écosystème **Sphere** (aux côtés de [Podcast Sphere](https://podcast.radiosphere.be)), l'application privilégie la décentralisation et le respect de l'auditeur :

- 🌐 **Catalogue mondial** : Plus de 50 000 fréquences et webradios alimentées par la communauté [radio-browser.info](https://www.radio-browser.info/) (avec résolution dynamique des miroirs et bascule automatique).
- 📡 **Connexion directe** : Connexion directe aux flux de streaming des radios (Icecast, Shoutcast, HLS) sans transcodage propriétaire.
- 🛡️ **Vie privée absolue** : Aucun compte requis, aucune inscription obligatoire, aucun tracking publicitaire. Tous vos favoris, collections et réglages sont stockés localement sur votre appareil.
- 📻 **Continuité de diffusion** : Gestion fine de la reconnexion automatique en cas de micro-coupure réseau et alerte intelligente sur les flux défaillants.

---

## 🚀 Fonctionnalités clés

- **Lecteur audio avancé & Métadonnées** :
  - Détection et affichage en temps réel du titre et de l'artiste en cours de diffusion (ICY metadata native et MediaSession).
  - Égaliseur graphique 8 bandes propulsé par la Web Audio API.
  - Détection automatique des flux indisponibles avec toast interactif pour retirer la station des favoris en un tap.
  - Animation de lecture Hiro personnalisée et visualiseur dynamique.
- **TimeBack Machine (Exclusivité)** :
  - Mise en mémoire tampon intelligente permettant de **rembobiner le direct** (pour réécouter une blague, une information ou un titre).
  - Enregistrement local d'extraits audio en direct au format Blob audio.
- **Radio Réveil & Veille intelligente** :
  - **Radio Réveil natif** : Planification fiable par alarme système Android (`setAlarmClock` + service avant-plan dédié), fondu sonore progressif et sonnerie de secours locale en cas d'absence de réseau.
  - **Minuteur de sommeil** (Sleep Timer) avec extinction progressive.
- **Écosystème & Continuité connectée** :
  - **Android Auto** : Interface sécurisée pour le tableau de bord, reprise automatique de la dernière station au démarrage de la voiture et navigation au volant synchronisée avec vos favoris.
  - **Google TV / Android TV** : Expérience salon 100 % adaptée, navigation intégrale à la télécommande (D-pad), économiseur OLED respecté et zéro altération de l'interface mobile.
  - **Google Cast (Chromecast)** : Diffusion fluide sur vos téléviseurs et enceintes connectées avec affichage personnalisé du titre et de la station.
  - **Passerelle Podcast Sphere** : Détection automatique des podcasts et replays associés à vos radios favorites (via iTunes), avec ouverture directe en un clic dans [Podcast Sphere](https://play.google.com/store/apps/details?id=com.fhm.podcastsphere) (`podcastsphere://podcast`).
- **Bibliothèque & Favoris** :
  - Création de collections thématiques personnalisées.
  - Tri par pays, genre, popularité ou ordre alphabétique.
  - Synchronisation sélective des stations souhaitées dans Android Auto.
  - Sauvegarde, export et import CSV de vos favoris.
- **Interface & Thème** :
  - Mode sombre néon immersif (`hsl(0 0% 4%)`), touches de dégradés bleu-violet et thème Obsidian Aurora.
  - Internationalisation complète en 17 langues (dont arabe avec support RTL natif, japonais, ukrainien, suédois, turc, polonais, etc.).

---

## 🛠️ Stack technique

- **Frontend** : [React 18](https://react.dev/), [TypeScript 5](https://www.typescriptlang.org/), [Vite 5](https://vitejs.dev/)
- **Style & Composants** : [Tailwind CSS v3](https://tailwindcss.com/), [shadcn/ui](https://ui.shadcn.com/), [Radix UI](https://www.radix-ui.com/), Lucide Icons
- **Couche Mobile & TV** : [Capacitor 8](https://capacitorjs.com/) (Target SDK 35, Android 13 à 15, Android TV Leanback)
- **Moteur Audio & Natif** :
  - HTML5 Audio & Web Audio API (égaliseur, tampon TimeBack Machine)
  - Android ExoPlayer & `MediaBrowserService` (Android Auto)
  - `IcyMetadataReader` natif (extraction des titres de flux)
  - Google Cast SDK (Chromecast)
  - Google Play Billing Library 8.0.0

---

## 💻 Démarrage rapide (Développement local)

### Prérequis

- [Node.js](https://nodejs.org/) (version 18 ou supérieure recommandée)
- `npm`

### Installation

```bash
# 1. Cloner le dépôt
git clone https://github.com/Mrbender7/radiosphere-app.git

# 2. Accéder au dossier du projet
cd radiosphere-app

# 3. Installer les dépendances
npm install

# 4. Lancer le serveur de développement local
npm run dev
