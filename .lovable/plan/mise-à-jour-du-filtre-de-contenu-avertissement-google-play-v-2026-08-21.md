# Mise à jour du filtre de contenu (avertissement Google Play — Violent Extremism)

## Contexte
La capture envoyée par Google montre l'écran Recherche avec des stations du Yémen (dont "Sam FM" et "Samaa FM", Yemen), liées à la sphère de propagande armée. Le filtre actuel (`src/services/contentFilter.ts`) couvre Al-Nour, Hezbollah, Hamas, Daesh, etc., mais rien sur le dossier yéménite (Houthis / Ansar Allah) ni sur les organes de propagande cités.

Le filtre est déjà appliqué aux trois bons endroits (API `RadioService`, garde de lecture `PlayerContext`, favoris `useFavorites`) — c'est la **liste** qu'il faut enrichir, plus deux angles morts à combler.

## Point d'attention important : "Sam FM"
Bloquer le nom nu "Sam FM" causerait beaucoup de faux positifs (Sam FM au Royaume-Uni, Pays-Bas, Nigeria… sont des radios musicales sans rapport). Au lieu d'un blocage global du nom, la proposition est un blocage **ciblé** :
- blocage par **UUID de station** et par **URL de flux exacte** (signal le plus fort, zéro faux positif) ;
- blocage par **règles nom + pays** : un nom de la liste sensible uniquement s'il est diffusé depuis le Yémen (`YE`) — même mécanique réutilisable pour d'autres pays plus tard ;
- blocage global uniquement pour les noms sans ambiguïté (Al-Masirah, 21 September, Al-Eman, etc.).

## Ce qui sera ajouté

### 1. Nouveaux mots-clés (blocage global, sans ambiguïté)
Houthi / Houthis / Huthi / Ansar Allah / Ansarallah, Al-Masirah / Almasirah / Al Masira, 21 September (radio/TV), Saba News, Al-Eman Radio, Al-Hodeidah propagande, plus les formes en écriture arabe (المسيرة, أنصار الله, الحوثي, الحوثيين, ٢١ سبتمبر, الإيمان) et les translittérations russes/turques/asiatiques comme pour les entrées existantes.
Ajout aussi de quelques groupes manquants dans la même famille : AQAP / Al-Qaeda in the Arabian Peninsula, Islamic Jihad / PIJ, Kataib Hezbollah, Houthi Media.

### 2. Nouvelle règle "nom + pays"
Nouveau champ `nameByCountry` dans la structure `Blocklist` : liste de paires (nom normalisé, code pays). Utilisée pour Sam FM / Samaa FM / Samaa FM 107.4 restreintes au Yémen, sans toucher aux homonymes ailleurs.

### 3. Nouvelle règle "identifiants exacts"
Champ `stationIds` (UUID Radio Browser) en plus du champ `streamUrls` déjà présent mais vide. Les stations exactement visibles sur la capture Google y seront ajoutées afin qu'elles disparaissent de façon certaine, indépendamment de leur nom.

### 4. Angles morts à combler
- **Caches locaux** : `useWeeklyDiscoveries` et le cache "découvertes de la semaine" en `localStorage` ré-affichent des stations enregistrées avant la mise à jour du filtre → passer le contenu du cache par `pruneBlockedFavorites` à la lecture.
- **File Android Auto** (`src/lib/nativeMediaQueue.ts`) : re-filtrer avant l'envoi au pont natif, pour qu'aucune station bloquée ne parvienne à l'interface voiture même via un ancien favori stocké.

### 5. Tests
Extension de `src/test/contentFilter.test.ts` :
- Sam FM (Yemen) bloqué / Sam FM (UK, NL) toujours autorisé ;
- Al-Masirah, 21 September, Ansar Allah, Houthi bloqués (latin + arabe) ;
- blocage par UUID et par URL de flux exacte ;
- non-régression sur les stations saines existantes.

### 6. Documentation
Mise à jour de la section modération de `about.md` et du prompt réutilisable `.lovable/prompts/radiosphere-content-filter-prompt.md` pour refléter les nouvelles règles (nom+pays, IDs).

## Fichiers touchés
- `src/services/contentFilter.ts` (liste + deux nouvelles règles de correspondance)
- `src/hooks/useWeeklyDiscoveries.ts` (nettoyage du cache)
- `src/lib/nativeMediaQueue.ts` (filtre avant le pont natif)
- `src/test/contentFilter.test.ts`
- `about.md`, `.lovable/prompts/radiosphere-content-filter-prompt.md`

Aucun changement de version ni de script PS1 dans ce plan : je te demanderai avant tout bump (v1.5.4 / versionCode 28) une fois le correctif validé.

## Question ouverte
Si tu peux récupérer les UUID Radio Browser exacts des stations de la capture (Sam FM, Samaa FM 107.4, Abdulbasit Abdulsamad, etc.), je les ajoute à la liste d'IDs pour un blocage sans ambiguïté. Sinon, les règles nom+pays suffiront.
