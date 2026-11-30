# Radio Sphere sur Google TV / Android TV

## Objectif

Rendre Radio Sphere installable et entièrement pilotable à la télécommande sur Google TV, avec le même fichier AAB que le téléphone, sans modifier ce que voient les utilisateurs sur smartphone.

## Point de retour (marqueur)

- Etat de référence : version 1.6.1 (32), enregistrement `f611aa1` « Prepare Radio Sphere 1.6.1 (32) with scrolling song titles and fitted settings header ».
- Dans l'historique de la conversation, le message de ce plan sert de repère : restaurer la version juste avant son approbation ramène l'app exactement à cet état.
- `radiosphere_v1_6_1.ps1` n'est pas modifié. Le travail TV utilise un nouveau script ; l'ancien reste utilisable à tout moment pour rebâtir la version téléphone actuelle.
- Chaque phase ci-dessous se termine par un contrôle « le téléphone est inchangé ». Si un contrôle échoue, on s'arrête avant la phase suivante.

## Principe de sécurité : un seul interrupteur « mode TV »

```text
Démarrage de l'app
      |
      v
Android dit-il "je suis une télévision" ?
      |                         |
     non                       oui
      |                         |
Interface actuelle       Interface Salon
(strictement identique)  (télécommande, paysage)
```

Tout ce qui est propre à la TV (mise en page, navigation, éléments masqués) dépend de cet interrupteur. Quand il est éteint, aucun style ni comportement nouveau ne s'applique. Windows et Linux restent inchangés également.

## Phase 0 — Correction du titre court qui clignote (téléphone, avant tout travail TV)

- Constat signalé : dans le lecteur plein écran, un titre assez court pour tenir sur la ligne clignote comme s'il hésitait à défiler.
- Cause lue dans le code : dans le lecteur plein écran, la zone du titre épouse la largeur du texte. La mesure compare une largeur avec décimales à une largeur arrondie, donc un titre qui tient peut être jugé « trop long » d'une fraction de pixel. Le défilement s'active, la zone s'élargit, la mesure repasse à « ça tient », et la boucle recommence. Le mini-lecteur n'a pas ce défaut car sa zone occupe toute la place disponible.
- Première étape : reproduire le clignotement dans l'aperçu avec un titre court, pour confirmer cette cause avant de corriger.
- Correction : mesurer la place réellement disponible sur la ligne (et non la zone ajustée au texte), comparer avec les mêmes arrondis et une petite tolérance, et ne changer d'état que si le résultat change vraiment.
- Contrôles : titre court immobile et centré, titre long qui défile, titre à la limite exacte, changement de chanson, texte Android agrandi, arabe (droite à gauche), mini-lecteur inchangé ; test automatique de la règle « tient / ne tient pas ».
- Livraison : correction indépendante de la TV, à joindre à la version 1.6.1 si elle n'est pas encore publiée, sinon à la suivante (selon votre choix au moment du build).

## Phase 1 — Installable sur TV (natif, aucun effet visuel sur téléphone)

- Déclarer l'app compatible TV : entrée dans l'écran d'accueil Google TV et bannière 320x180 aux couleurs de la marque (dégradé bleu-violet, logo, « Radio Sphere »).
- Déclarer comme facultatifs l'écran tactile, la localisation/GPS, le Wi-Fi, le Bluetooth et le micro. Sans cela, Google Play masque l'app sur les TV, notamment à cause de l'autorisation de localisation héritée de Chromecast.
- Vérifier que l'écran principal n'est pas verrouillé en portrait ; sinon l'autoriser en paysage uniquement sur TV.
- Faire remonter l'information « TV » du natif vers l'app.
- Contrôle : l'app se lance sur un téléviseur ou l'émulateur Google TV ; sur téléphone, rien ne change (lecture, Android Auto, Chromecast, réveil, achat).

## Phase 2 — Navigation à la télécommande

- Chaque élément actionnable devient atteignable avec Haut/Bas/Gauche/Droite/OK, avec un halo bleu-violet bien visible (style « glow » existant) et un léger agrandissement.
- Les flèches déplacent la sélection vers l'élément le plus proche dans la direction choisie ; la liste défile pour garder l'élément visible.
- A l'ouverture d'un écran ou d'une fenêtre, la sélection se place sur un élément logique ; à la fermeture, elle revient d'où elle venait.
- Touche Retour : hiérarchie actuelle conservée (fenêtre, lecteur plein écran, retour à l'accueil, confirmation de sortie).
- Touches Lecture/Pause et Suivant/Précédent de la télécommande reliées aux commandes existantes.
- Recherche : le champ ouvre le clavier TV à l'écran ; les genres restent accessibles sans saisie.

## Phase 3 — Interface « Salon » (TV uniquement)

- Menu vertical à gauche (Accueil, Recherche, Favoris, Réglages) à la place de la barre du bas.
- Grilles de stations plus larges, textes agrandis pour une lecture à 3 mètres, marges de sécurité sur les bords de l'écran.
- Lecteur plein écran en paysage : pochette à gauche ; station, titre défilant et commandes à droite. La station reste l'élément le plus visible, comme sur téléphone.
- Mini-lecteur conservé en bas, atteignable à la télécommande.
- Thème Obsidian Aurora, égaliseur, minuterie de sommeil, titres en direct et historique Premium : disponibles, curseurs réglables aux flèches.
- TimeBack Machine : commandes aux flèches (retour arrière par pas, pas de glisser).

## Phase 4 — Ce qui est masqué ou adapté sur TV

| Fonction | Sur TV | Raison |
|---|---|---|
| Bouton Chromecast | masqué | l'app tourne déjà sur le téléviseur |
| Choix Android Auto des favoris | masqué | sans objet |
| Réveil radio | masqué en première version | un téléviseur éteint ne se rallume pas de façon fiable |
| Import/export CSV, enregistrement de fichiers | masqué | pas de sélecteur de fichiers standard |
| Partage, liens externes, YouTube/Spotify | adresse affichée à l'écran au lieu d'ouvrir un navigateur | beaucoup de TV n'ont pas de navigateur |
| Demandes d'autorisations à l'accueil | réduites au nécessaire | pas de localisation ni d'appareils à proximité |
| Fenêtres « Notez-nous » | conservées si la fiche s'ouvre, sinon masquées | à vérifier sur appareil |
| Achat Premium | conservé | Google Play Billing fonctionne sur TV ; à tester |

## Phase 5 — Build, tests et Play Console

- Nouveau script de build copié de la 1.6.1 avec les ajouts TV (bannière, déclarations, contrôles automatiques « [OK]/[ERREUR] » comme pour le réveil).
- Numéro de version : aucun changement sans votre accord. Proposition au moment du build : 1.7.0 (33).
- Tests automatiques : règle de déplacement de la sélection, détection du mode TV, non-régression des tests actuels.
- Contrôle dans l'aperçu : mode TV simulé en 1920x1080 piloté uniquement au clavier, puis mode téléphone 393x852 comparé à l'état actuel.
- Vos tests : émulateur Google TV d'Android Studio pour la navigation (les titres en direct n'y fonctionnent pas, comme déjà constaté), puis un vrai téléviseur ou boîtier Google TV pour le son, les titres, l'achat et la mise en veille.
- Play Console : activer le format Android TV, fournir la bannière TV 1280x720 et au moins une capture 1920x1080, envoyer d'abord en test interne. Utiliser si possible une piste dédiée Android TV afin qu'un refus de la revue TV ne retarde pas les mises à jour téléphone (à confirmer dans la console au moment de l'envoi).
- Documentation : `about.md`, `VERSIONS.md`, guide utilisateur, notes de version en 17 locales, mémoire du projet (plateformes : ajout de Google TV).

## Risques et parades

- Revue Google TV stricte (tout doit fonctionner sans tactile) : parcours complet à la télécommande vérifié écran par écran avant envoi.
- Régression téléphone : interrupteur unique, contrôle téléphone à chaque phase, script 1.6.1 intact.
- Appareils TV peu puissants : animations lourdes (flou, visualiseur) allégées en mode TV.
- Lecture en arrière-plan sur TV : le service de lecture actuel est réutilisé ; comportement à valider sur appareil réel.

## Détails techniques

- Détection : méthode native dans `RadioAutoPlugin.java` (`UiModeManager` type télévision ou fonctionnalité leanback), lue une fois par `src/lib/tvMode.ts`, qui pose la classe `tv` sur `<html>` ; paramètre `?tv=1` réservé à l'aperçu pour les tests.
- Manifest, injecté par le script et documenté dans `AndroidManifest-snippet.xml` : `uses-feature` `android.software.leanback`, `android.hardware.touchscreen`, `android.hardware.location`, `android.hardware.location.gps`, `android.hardware.wifi`, `android.hardware.bluetooth`, `android.hardware.microphone` en `required="false"` ; catégorie `LEANBACK_LAUNCHER` sur l'activité principale ; `android:banner="@drawable/tv_banner"` (fichier dans `android-auto/res/drawable-xhdpi/`, avec son étape de copie).
- Aucune nouvelle autorisation ; `USE_EXACT_ALARM` et `USE_FULL_SCREEN_INTENT` restent interdits.
- Navigation : `src/lib/tvFocus.ts` (choix géométrique du voisin, fonction pure testée) et `src/hooks/useTvNavigation.ts` (écoute des flèches, actif seulement en mode TV). Les `div` cliquables de `FullScreenPlayer`, `SongHistorySheet` et des cartes deviennent focalisables.
- Titre défilant : `SongTitleMarquee.tsx` mesure la largeur du parent de la fenêtre en mode centré, tolérance de 1 px, `setDistance` seulement si la valeur change ; règle extraite en fonction pure testée.
- Mise en page : nouveau `TvSideNav.tsx` rendu à la place de `BottomNav` dans `Index.tsx` ; styles TV regroupés sous `html.tv` dans `src/index.css` ; composants existants non dupliqués.
- Masquages : un seul helper `isTv()` consulté par `CastButton`, `AlarmCard`, `ShareRateButtons`, import/export des favoris, `WelcomePage`.
- Règle à ajouter dans `AGENTS.md` : tout comportement TV passe par `tvMode`, jamais par la taille d'écran.

## Hors périmètre de cette version

- Rangées de recommandations sur l'écran d'accueil Google TV, recherche vocale globale, réveil sur TV, synchronisation des favoris entre téléphone et TV (dépend du futur serveur).
