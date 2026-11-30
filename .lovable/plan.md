# Titres défilants et en-tête des réglages

## 1. Afficher entièrement les chansons
- Remplacer la troncature actuelle du titre et de l’artiste dans le mini lecteur et le lecteur plein écran par un défilement horizontal, uniquement lorsque le texte dépasse la place disponible.
- Conserver la station en grand et la chanson sur une seule petite ligne, avec son icône fixe : aucun ajout de bouton ni de ligne.
- Reprendre la vitesse existante de 40 pixels/seconde, avec une boucle fluide. Les titres courts restent immobiles ; chaque nouveau morceau repart du début.
- Recalculer le débordement lorsque le morceau, la largeur disponible ou les polices changent, notamment avec les commandes Premium, le visualiseur et Chromecast.
- Respecter la préférence système de réduction des animations ; dans ce cas, garder un texte statique avec accès au titre complet sans animation.

## 2. Stabiliser le titre des réglages
- Conserver « Radio Sphere » centré en haut, sur une seule ligne, avec le logo à gauche et le style actuel.
- Remplacer le placement absolu actuel par une disposition qui réserve réellement la largeur nécessaire au titre et au logo. Le retour à la ligne observé sur Android n’est pas encore reproduit ; cette disposition éliminera le risque de largeur insuffisante lié au placement actuel.
- Placer « Réglages » en dessous, aligné sur le bord des cartes Langue, Minuterie, etc., sans déplacer leur contenu.
- Préserver les marges de sécurité Android et éviter tout chevauchement sur écran étroit ou avec une taille de texte agrandie.

## 3. Android Auto et version 1.6.1 (32)
- Vérifier que les titres longs sont transmis intégralement à Android Auto, en lecture native comme en lecture pilotée depuis l’application, avec la station en deuxième ligne et sans ancien morceau après changement de station.
- Le service transmet actuellement le titre complet via `MediaSessionCompat`. Android Auto construit son propre écran : le défilement web ne s’y applique pas et son animation ne peut pas être imposée par l’application. Vérifier le rendu disponible sans promettre un défilement sur tous les véhicules et sans simuler le défilement en modifiant continuellement les métadonnées.
- Passer à **1.6.1, VersionCode 32**, comme demandé ; synchroniser les informations de version, l’écran de mise à jour, le pied de page d’accueil et l’historique des versions.
- Créer `radiosphere_v1_6_1.ps1` à partir du script 1.6.0, conserver les anciens scripts à la racine et adapter les versions, le dossier de destination, les messages et les vérifications finales.
- Conserver la copie des fichiers natifs des titres, du réveil et des autres fonctions, ainsi que la configuration R8 et le rappel de récupération de `mapping.txt`.
- Préparer les notes de version dans les 17 locales Play Store, sans annoncer un défilement Android Auto universel.

## Vérifications
- Contrôler les deux lecteurs avec des titres courts et longs, un changement de morceau et une station sans titre ; vérifier le défilement effectif et l’absence de débordement.
- Vérifier les réglages sur plusieurs largeurs mobiles, dont 393 pixels et un écran plus étroit, avec les polices chargées et du texte agrandi ; contrôler aussi l’affichage arabe.
- Exécuter les tests existants concernés et contrôler les erreurs de l’aperçu.
- La validation du rendu Android réel nécessitera un contrôle sur téléphone après reconstruction de l’application.
- Ajouter au script une vérification des chansons longues dans les deux lecteurs, du titre des réglages sur Android et de la transmission complète sur Android Auto ; le rendu automobile devra être confirmé sur un écran compatible.
- Contrôler statiquement le nouveau script et la cohérence **1.6.1 / 32** ; son exécution et la compilation complète de l’AAB restent à effectuer dans l’environnement Windows/Android de Franck.

## Détails techniques et périmètre
- Centraliser le défilement de la ligne chanson dans un petit élément partagé utilisant `ResizeObserver`, sans modifier le défilement existant des stations.
- Changements limités à l’affichage, à la vérification Android Auto et à la préparation de version : aucun changement de lecture audio, d’historique ou de droits Premium. Une correction native ne sera apportée que si la vérification révèle une perte de titre dans sa transmission.
- Mettre à jour la règle de présentation pour autoriser ce défilement discret demandé, en remplacement de la restriction antérieure sur une deuxième ligne animée.
- Dès l’approbation, inscrire ces tâches dans `roadmap.md` et suivre leur réalisation ; en mode plan, seul le présent plan est modifié.
