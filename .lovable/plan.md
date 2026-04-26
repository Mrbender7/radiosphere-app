# Section "Populaire près de chez vous" sur l'accueil

## Objectif

Éviter l'effet "page vide" lors du premier lancement (juste après la modale d'accueil) en proposant immédiatement 10 stations populaires localisées dans le pays de l'utilisateur, avec un filtre langue. La section disparaît automatiquement dès que l'utilisateur a 3 favoris ou plus.

## Comportement utilisateur

- Affichage d'une nouvelle section sur `HomePage`, placée **avant** "Vos favoris" pour être immédiatement visible au premier lancement.
- Titre : "Populaire près de chez vous" (avec une icône `MapPin`), traduit dans les 9 langues.
- Liste des **10 stations les plus cliquées** (`order=clickcount`) du pays détecté.
- **Sélecteur de langue** discret au-dessus de la liste (chip déroulant). Liste construite dynamiquement à partir des langues réellement présentes dans les stations renvoyées + option "Toutes les langues" par défaut.
- Section **masquée automatiquement** dès que `favorites.length >= 3`.
- Si la détection de pays échoue (offline / API down / refus) : section non affichée, pas d'erreur visible.

## Détection du pays

- Utilisation de l'API gratuite `https://ipapi.co/json/` (sans clé, CORS ouvert) pour récupérer `country_name` et `country_code`.
- Fallback secondaire : `https://ipwho.is/` (sans clé, CORS ouvert).
- Mappage du `country_name` retourné vers la valeur attendue par Radio-Browser (ex. "United States" → "The United States Of America"). Mappage simple via une table couvrant les ~40 pays courants déjà utilisés dans `SearchPage`.
- Résultat caché 7 jours dans `localStorage` (`radiosphere_geo_country`) pour éviter de refaire l'appel à chaque démarrage.

## Récupération des stations

- Nouveau hook `useNearbyPopular(country)` :
  - Utilise `useQuery` (TanStack Query) avec `staleTime: 1h`.
  - Appelle `radioBrowserProvider.searchStations({ country, order: "clickcount", reverse: "true", limit: 30, hidebroken: "true" })`.
  - Récupère 30 stations puis filtre côté client par langue selon le sélecteur, et limite l'affichage à 10.
  - Récupérer 30 (et non 10) permet d'avoir assez de diversité linguistique pour que le filtre soit utile.

## Plan d'implémentation

1. **`src/utils/geoLocation.ts`** (nouveau) : fonction `detectUserCountry()` avec cache localStorage 7 jours, fallback sur 2 services IP, mappage vers nom Radio-Browser.
2. **`src/hooks/useNearbyPopular.ts`** (nouveau) : hook React Query qui charge les 30 stations populaires du pays.
3. **`src/components/NearbyPopularSection.tsx`** (nouveau) : composant qui contient le titre, le filtre langue (chips horizontaux) et la `ScrollableRow` de `StationCard`. Auto-déduit la liste des langues disponibles.
4. **`src/pages/HomePage.tsx`** : importer la section, l'insérer juste avant "Vos favoris", la conditionner par `favorites.length < 3` et présence d'un pays détecté + données non vides.
5. **`src/i18n/translations.ts`** : ajouter les clés `home.nearbyPopular`, `home.allLanguages`, `home.filterByLanguage` dans les 9 langues.

## Détails techniques

```
Affichage section:
  show = (favorites.length < 3) && country && stations.length > 0
```

```text
[Header HomePage]
[Recently played]   (si recent.length > 0)
[Populaire près de chez vous 📍]  ← NOUVEAU, conditionnel
  └─ chips: [Toutes] [Français] [Néerlandais] ...
  └─ ScrollableRow de 10 cards
[Vos favoris]
[Découvertes hebdo]
[Genres]
```

- Pas de demande de permission de géolocalisation (on utilise uniquement l'IP, transparent pour l'utilisateur).
- Aucun appel réseau supplémentaire si `favorites.length >= 3` (le hook ne se déclenche pas, condition de rendu en amont).
- Les noms de langues affichés réutilisent `translateLanguageName` déjà présent dans `src/i18n/languageNames.ts`.
