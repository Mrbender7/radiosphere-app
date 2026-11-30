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

## Vérifications
- Contrôler les deux lecteurs avec des titres courts et longs, un changement de morceau et une station sans titre ; vérifier le défilement effectif et l’absence de débordement.
- Vérifier les réglages sur plusieurs largeurs mobiles, dont 393 pixels et un écran plus étroit, avec les polices chargées et du texte agrandi ; contrôler aussi l’affichage arabe.
- Exécuter les tests existants concernés et contrôler les erreurs de l’aperçu.
- La validation du rendu Android réel nécessitera un contrôle sur téléphone après reconstruction de l’application.

## Détails techniques et périmètre
- Centraliser le défilement de la ligne chanson dans un petit élément partagé utilisant `ResizeObserver`, sans modifier le défilement existant des stations.
- Changements limités à l’affichage : aucun changement de lecture audio, de métadonnées natives, d’historique ou de droits Premium.
- Mettre à jour la règle de présentation pour autoriser ce défilement discret demandé, en remplacement de la restriction antérieure sur une deuxième ligne animée.
- Version conservée à **1.6.0 (31)** ; aucune incrémentation ni modification du script de build nécessaire pour ces ajustements visuels.
