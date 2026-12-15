# Quatre classements avec sections dépliables dans les favoris

## Résultat attendu

- Ajouter **« Par collection »** à côté de **A-Z**, **Par pays** et **Par genre**.
- Transformer chaque classement en sections repliables :
  - **A-Z** : une section par initiale, avec une section **#** pour les noms commençant sans lettre.
  - **Par pays** : une section par pays, comme « Belgium ».
  - **Par genre** : une section par genre principal.
  - **Par collection** : une section par collection, plus **« Sans collection »** pour les radios non classées.
- Chaque en-tête affiche son nom, le nombre de radios et une flèche. Un clic ou OK sur la télécommande développe ou referme la section.
- Les sections sont **toutes refermées lorsqu’on change de classement**. Leur ouverture est indépendante et reste mémorisée pendant qu’on utilise le classement courant.
- Les sections et les radios qu’elles contiennent restent classées alphabétiquement.

## Collections et comportement existant

- Le classement **Par collection** est **réservé à Premium** : pour un compte gratuit, son bouton porte un cadenas et ouvre la présentation Premium sans changer le classement actif.
- Conserver les filtres actuels « Toutes », « Android Auto » et les collections ; ils continuent de limiter les radios avant le regroupement.
- Après l’enregistrement d’un favori, ouvrir si nécessaire sa nouvelle section et le ramener à l’écran, afin de conserver le correctif qui évite le retour en haut de la liste.
- Ne rien changer aux données des favoris, à la lecture, à Android Auto, aux widgets ou au réveil.

## Interface et navigation

- Garder les quatre boutons sur une rangée défilable horizontalement pour éviter tout débordement sur petit écran.
- Utiliser de vrais boutons d’en-tête avec état ouvert/fermé et une flèche animée, compatibles avec le clavier et la télécommande Google TV.
- Les radios d’une section refermée ne doivent ni occuper d’espace ni être atteignables par la télécommande.
- Conserver les règles RTL, les thèmes et la navigation par lignes existants ; aucune modification native Android n’est nécessaire.
- Ajouter les nouveaux libellés dans les 17 langues : « Par collection », « Sans collection » et les libellés d’accessibilité des sections.

## Détails techniques

- Refondre le regroupement de `src/pages/LibraryPage.tsx` autour d’un modèle commun `{ clé, titre, stations }` pour les quatre modes, au lieu de dupliquer le rendu des sections.
- Extraire les règles pures de regroupement dans un module `src/lib/favoriteGroups.ts` afin de tester précisément les initiales, pays, genres, collections et stations sans collection.
- Gérer un ensemble de sections ouvertes propre au classement actif ; le réinitialiser à chaque changement de classement et préserver les ouvertures lors des autres mises à jour de la liste.
- Ajouter les traductions dans `src/i18n/translations.ts` et réutiliser la modale Premium déjà présente.

## Vérifications

- Tests des règles : groupement A-Z et cas **#**, groupement par pays, genre, collection et **Sans collection**, ordre alphabétique des groupes et des radios.
- Tests d’interface : toutes les sections refermées après chaque changement de classement, ouverture/fermeture indépendante, compte de stations exact, cadenas et présentation Premium pour un compte gratuit.
- Vérifier qu’une station déplacée vers une autre collection reste retrouvable après enregistrement et que la liste ne revient pas en haut.
- Vérifier dans l’aperçu les quatre classements sur téléphone et en mode TV, avec navigation aux flèches et OK, sans erreur console.
- Exécuter les tests existants des favoris et de la navigation TV pour détecter toute régression.
