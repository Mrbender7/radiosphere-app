# Récepteur Chromecast : Radio Sphere et Hiro

## Modifications prévues
- Garantir le titre **Radio Sphere** en haut à gauche. Il est déjà correct dans `public/cast-receiver.html`, mais `docs/receiver.html` affiche encore « RadioSphere.be » : harmoniser cette copie pour éviter de republier l’ancien nom.
- Remplacer l’antenne centrale et les animations de genres par **la même vidéo Hiro que dans le lecteur plein écran**, avec son image d’attente, sans recréer l’animation.
- Conserver un emplacement carré stable, adapté à la télévision, et le nom de la station en dessous (« En attente… » avant le choix d’une station).
- Lire Hiro en boucle, sans son, à **1,5×** pendant la lecture radio ; le mettre en pause en conservant son image lorsque la radio est arrêtée ou en pause.
- Ne pas modifier la diffusion audio, les commandes Chromecast, le lecteur téléphone/TV ni le numéro de version.

## Détails techniques
- Remplacer le bloc SVG central et retirer la logique qui le remplace selon les genres, afin qu’un changement de station ne fasse pas disparaître Hiro.
- Relier uniquement la vidéo décorative aux événements de lecture/pause/arrêt du récepteur Cast ; garder la gestion existante des flux.
- Utiliser des adresses HTTPS accessibles depuis `radiosphere.be` pour la vidéo et son image : les chemins relatifs `/__l5e/…` du lecteur ne doivent pas être repris tels quels sur cet autre hébergement.
- Maintenir la copie `docs/receiver.html` cohérente avec la page active.

## Vérifications et mise en ligne
- Vérifier le rendu à plusieurs tailles de télévision, le chargement de la vidéo et de l’image, et les états attente, lecture, pause et changement de station avec une simulation des événements Cast.
- Ajouter et exécuter un test ciblé du comportement de la vidéo (vitesse 1,5× et lecture/pause).
- Fournir les éléments à republier sur le site officiel ; modifier GitHub seul ne garantit pas la mise à jour de `https://radiosphere.be/cast-receiver.html`.
- La validation finale sur un vrai Chromecast restera à faire après publication de cette page.
