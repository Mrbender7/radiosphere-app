# Finitions Google TV : égaliseur, navigation des réglages, images plus rapides

## Ce que j'ai constaté dans le code

**Égaliseur** — Le choix « égaliseur activé » est mémorisé. Au lancement, l'app essaie donc de l'activer immédiatement, alors qu'aucune station ne joue encore. Elle affiche « Lance d'abord une station », éteint l'égaliseur et le marque « indisponible » jusqu'à la fermeture de l'app : l'interrupteur est alors grisé avec le message « pas disponible sur ce flux », même après avoir lancé une station. D'où l'obligation de quitter et revenir. Ce défaut n'est pas propre à la TV, il touche aussi le téléphone.

**Réglages** — Un menu replié est seulement écrasé à hauteur zéro et rendu transparent ; ses boutons existent toujours derrière. La télécommande les considère comme sélectionnables et les parcourt un par un.

**Images** — Les logos des stations viennent du site de chaque radio et ne sont pas préchargés : ils sont redemandés à l'affichage, et gardés ou non selon ce que le site de la radio autorise. Le bouton TimeBack Machine utilise une image de 1920 × 1920 (2,3 Mo) pour un bouton de quelques dizaines de pixels, et l'image de remplacement des stations pèse 1,4 Mo : c'est le petit délai visible.

## Ce qui va changer

### 1. Égaliseur
- Au lancement sans station, l'égaliseur attend simplement la première lecture, sans message d'erreur, et s'active tout seul quand la station démarre.
- Le choix de l'utilisateur reste mémorisé : un échec ne l'éteint plus définitivement.
- L'interrupteur n'est plus jamais bloqué ; à chaque changement de station, la disponibilité est réévaluée.
- Si une station ne permet vraiment pas le traitement du son, le message le dit pour cette station seulement, et l'égaliseur revient à la station suivante.
- Les messages d'erreur, aujourd'hui uniquement en français, sont traduits dans les 16 langues.
- Première étape : vérifier ce qui se passe en changeant vers une station incompatible alors que l'égaliseur tourne déjà, et garantir que le son n'est jamais coupé.

### 2. Navigation dans les réglages (TV)
- La télécommande ignore tout ce qui se trouve dans un menu replié : on passe d'un titre de menu au suivant.
- OK sur un titre déroule le menu ; ses options deviennent alors accessibles avec les flèches.
- La règle est générale (tout contenu masqué par son conteneur est ignoré), donc elle couvre aussi les encadrés d'information repliables et les futurs menus.
- Rien ne change sur téléphone.

### 3. Images plus rapides
- Versions allégées de l'image du bouton TimeBack Machine et de l'image de remplacement, même rendu visuel.
- Ces deux images sont chargées dès l'ouverture de l'app.
- Les logos des favoris et des stations récentes sont chargés en avance au démarrage, et le logo du lecteur n'attend plus d'être visible pour se charger.
- Limite : une radio dont le site interdit la conservation de son logo le rechargera toujours.

### 4. Version et script
- On reste en 1.7.2 (35) : les corrections s'ajoutent à cette version, sans changer les numéros.
- Le script `radiosphere_v1_7_2.ps1` est relu et ajusté si nécessaire ; l'historique des versions et les notes Play Store 1.7.2 (17 locales) sont complétés.

## Vérifications
- Tests automatiques : règle « menu replié ignoré » et règle d'attente de l'égaliseur.
- Simulation du mode TV dans le navigateur : parcours des réglages repliés puis dépliés ; lancement avec égaliseur mémorisé, puis lecture.
- Contrôle que l'écran téléphone est inchangé.
- À tester par vous sur le téléviseur : égaliseur au lancement, et rapidité d'affichage.

## Détails techniques
- `src/contexts/EqualizerContext.tsx` : l'activation n'échoue plus quand `globalAudio` n'a pas de source ; elle se relance sur les événements de lecture de l'élément audio. `disableAfterFailure` ne persiste plus `enabled: false` et `isAvailable` est remis à vrai au changement de source. Règle de décision extraite dans `src/lib/` avec son test. Textes passés par `t()`.
- `src/components/EqualizerModal.tsx` : l'interrupteur n'est plus désactivé par `isAvailable`.
- `src/lib/tvFocus.ts` + `src/hooks/useTvNavigation.ts` : `isUsable` rejette un élément dont le centre est hors de la zone visible d'un ancêtre `overflow: hidden` (fonction pure testée) et un ancêtre à opacité nulle.
- `src/assets/tbm-logo.png`, `station-placeholder.png` : réduits (environ 256 px) et recompressés ; préchargement au démarrage ; `loading="lazy"` retiré dans `MiniPlayer` et `FullScreenPlayer`.
- Préchargement des logos via `new Image()` pour favoris et récents, limité en nombre.
- `AGENTS.md` : une règle par décision (menus repliés, attente de l'égaliseur).
