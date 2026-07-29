## Objectif

Ajouter un pare-feu de contenu côté client dans RadioSphere pour filtrer silencieusement les stations problématiques (ex : Al Nour Radio) issues du catalogue Radio Browser, à trois niveaux : listes affichées, lecture, et données locales (favoris/récents).

## Architecture

### 1. Nouveau service : `src/services/contentFilter.ts`

Un module léger, sans dépendance, exportant :

- `normalizeText(input: string): string` — minuscules, `NFD` + suppression des diacritiques, retrait de la ponctuation/espaces multiples. Utilisé pour toutes les comparaisons.
- `isStationSafe(station: RadioStation): boolean` — teste `name`, `homepage`, `streamUrl`, `tags` contre la blocklist.
- `filterStationList(stations: RadioStation[]): RadioStation[]` — filtre silencieux (`.filter(isStationSafe)`).
- `pruneBlockedFavorites<T extends RadioStation>(list: T[]): T[]` — helper pour nettoyage local.
- `loadRemoteBlocklist(url?: string): Promise<void>` — chargement optionnel d'un JSON distant (structure ci-dessous), fusion en mémoire, échec silencieux si offline.

Blocklist interne (constantes exportables) :

```ts
{
  names: string[];          // sous-chaînes normalisées : "alnour", "alnourradio", "النور"→normalisée
  domains: string[];        // sous-chaînes d'URL : "alnour", "hezbollah", ...
  streamUrls: string[];     // URL exactes normalisées (correspondance forte)
  keywords: string[];       // sous-chaînes tags/name : "hezbollah", "hamas", ...
  regex: RegExp[];          // patterns compilés à l'import (ex : /\bal[\s-]?nour\b/i)
}
```

Format JSON distant attendu (mêmes clés que ci-dessus, chaînes simples ; les `regex` distantes sont converties via `new RegExp(str, "i")` avec try/catch).

Performance : la blocklist est figée au chargement ; les regex sont pré-compilées ; `isStationSafe` court-circuite dès le premier match. Impact O(n×k) trivial pour n ≤ 100 et k ≈ 30.

### 2. Intégration API (interception unique)

Toutes les requêtes stations passent par `src/services/RadioService.ts`. On applique le filtre **une seule fois** en sortie de chaque méthode du `radioBrowserProvider` :

- `searchStations` (API + fallback GitHub)
- `getTopStations`
- `getStationsByTag`
- `getStationsByCountry`
- `searchStationByUrl` — renvoie `null` si la station résolue est bloquée.

Bénéfice : couvre automatiquement `HomePage`, `SearchPage`, `NearbyPopularSection`, `useWeeklyDiscoveries` sans les toucher.

### 3. Playback Guard

Dans `src/contexts/PlayerContext.tsx`, ajouter un contrôle en tête de la fonction `play(station)` (ligne ~44 de l'interface) : si `!isStationSafe(station)`, on affiche un toast neutre (« Flux indisponible » traduit via `i18n`), on n'initialise pas l'audio, et on ne notifie ni le natif ni la MediaSession. Garantit qu'un favori encore présent en RAM ou un lien Cast entrant ne peut pas contourner le filtre.

### 4. Nettoyage local au démarrage

- `src/hooks/useFavorites.ts` : au chargement initial des `favorites` et `recent` depuis `localStorage`, appliquer `pruneBlockedFavorites` et réécrire le storage si la longueur change. Silencieux, sans notification.
- Même traitement pour l'historique/récents (`useRecentStations`).
- Effet secondaire : `FavoritesContext` re-synchronisera automatiquement le natif Android Auto avec la liste nettoyée (aucune modification supplémentaire nécessaire).

### 5. i18n

Ajouter une clé `player.streamUnavailable` (neutre, ex : « Flux indisponible ») dans les 16 langues de `src/i18n/translations.ts`.

## Détails techniques

- **Normalisation Unicode** : `input.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "")`. Gère latin accentué, arabe (via translittérations couramment saisies), et variantes typographiques.
- **Correspondance** : `normalize(station.name).includes(normalize(entry))` pour `names`/`keywords` ; `station.homepage`/`streamUrl` en lowercase brut pour `domains` (pas de normalisation Unicode sur URLs).
- **Extensibilité distante** : URL configurable via constante `REMOTE_BLOCKLIST_URL` (initialement `null` — activation dans une release future). Fetch avec timeout court (3 s), pas de blocage du rendu, cache 24 h en `localStorage`.
- **Aucun log identifiant** les stations bloquées (évite toute impression de « censure » visible dans la console utilisateur en prod) — un `console.debug` générique compteur uniquement.
- **Test unitaire** (`src/test/`) : cas Al Nour (variantes « Al Nour », « Al-Nour », « ALNOUR », « النور »), station saine, URL sur domaine bloqué.

## Fichiers touchés

```text
CREATE  src/services/contentFilter.ts
CREATE  src/test/contentFilter.test.ts
EDIT    src/services/RadioService.ts        (wrap des 4 méthodes + searchStationByUrl)
EDIT    src/contexts/PlayerContext.tsx      (guard dans play())
EDIT    src/hooks/useFavorites.ts           (prune au boot + recents)
EDIT    src/i18n/translations.ts            (clé streamUnavailable ×16)
```

Aucun changement de version (v1.5.1 en cours) — à bumper ensuite quand tu voudras rebuilder l'AAB pour Google.

## Blocklist initiale proposée

- `names` : `al nour`, `alnour`, `al-nour`, `radio al nour`, `النور`
- `domains` : `alnour.com.lb`, `alnour.fm` (à confirmer d'après la homepage de la station dans Radio Browser)
- `keywords` : `hezbollah`, `hamas`, `isis`, `daesh`, `al-qaeda`, `taliban`
- `regex` : `/\bal[\s-]?nour\b/i`

Tu pourras affiner cette liste après implémentation ; l'architecture permet d'y ajouter des entrées sans refactor.