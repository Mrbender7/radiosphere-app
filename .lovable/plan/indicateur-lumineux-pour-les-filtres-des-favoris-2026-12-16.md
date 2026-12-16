# Indicateur lumineux pour les filtres des favoris

## Objectif

Rendre évident qu’une rangée de filtres peut être balayée horizontalement lorsque certains choix sont cachés hors de l’écran, sans changer sa présentation actuelle.

La solution retenue est un **halo bleu-violet discret sur le bord**, sans flèche, bouton supplémentaire, texte ou animation clignotante.

## Comportement

- Conserver les filtres sur **une seule ligne**, avec leurs dimensions, espacements, marges et défilement horizontal actuels.
- Ajouter l’indice lumineux aux deux rangées concernées : **classement** (A-Z, pays, genre, collection) et **filtrage par collection**.
- À gauche de la rangée, afficher un halo à droite uniquement lorsqu’il reste réellement des éléments à découvrir dans cette direction.
- Après un balayage, afficher aussi un halo à gauche si des éléments précédents sont masqués.
- Faire disparaître chaque halo dès que son extrémité est atteinte ; n’afficher aucun halo lorsque tout tient à l’écran.
- Mettre l’état à jour pendant le défilement, après un changement de collections, de langue, de taille d’écran ou de contenu.
- Garder les halos purement décoratifs : ils ne doivent jamais intercepter un toucher, un clic ou la télécommande.
- Conserver le fonctionnement des filtres, du mode Premium et de la navigation Google TV. Aucun changement natif, de numéro de version ou de notes de version n’est nécessaire.

## Détails techniques

- Entourer les deux rangées de `LibraryPage.tsx` d’un petit conteneur réutilisable dédié à cet indicateur, sans modifier le composant `ScrollableRow` utilisé ailleurs avec ses propres flèches.
- Calculer la présence de contenu masqué à partir de `scrollLeft`, `clientWidth` et `scrollWidth`, avec une petite tolérance pour les arrondis et le mode RTL.
- Écouter le défilement et utiliser `ResizeObserver` pour recalculer les débordements lorsque la rangée ou son contenu change.
- Dessiner les halos avec des éléments `pointer-events-none` et `aria-hidden`, en utilisant les couleurs sémantiques `primary` et `accent` du thème, avec un dégradé transparent et une légère lueur bleu-violet.
- Isoler la règle de calcul dans une petite fonction testable ; ne rien ajouter aux préférences ou au stockage local.

## Vérifications

- Tester les quatre états : aucun débordement, début de rangée, milieu de rangée et extrémité atteinte.
- Vérifier dans l’aperçu mobile avec beaucoup de collections : halo initial à droite, deux halos au milieu, disparition du halo droit à la fin.
- Vérifier qu’avec peu de collections aucun halo n’apparaît et que le balayage ainsi que la sélection des filtres restent identiques.
- Contrôler les thèmes standard et Premium, une largeur de tablette, le sens RTL et le mode Google TV sans modifier la navigation à la télécommande.
- Exécuter les tests ciblés puis la suite complète et contrôler le build Web.
