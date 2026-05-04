## Objectif

Dans l'écran Android Auto, supprimer le menu **"Top Stations"** et le remplacer par un menu **"Découvertes"** (max 10 stations). L'utilisateur pourra changer le pays utilisé pour générer ces découvertes depuis les Réglages de l'app.

Nouvel ordre des menus dans Android Auto :
1. **Mes Favoris**
2. **Récents**
3. **Découvertes**

## Changements côté natif Android (`android-auto/RadioBrowserService.java`)

1. Renommer la constante `TOP_STATIONS_ID` → `DISCOVERIES_ID` (valeur `"discoveries"`).
2. Ajouter une constante `KEY_DISCOVERIES_COUNTRY` pour lire le pays choisi par l'utilisateur depuis les `SharedPreferences` (`RadioAutoPrefs`). Si vide → comportement "monde entier" (fallback API `topvote` global).
3. Dans `onLoadChildren` :
   - **ROOT_ID** : émettre les items dans le nouvel ordre Favoris → Récents → Découvertes.
   - **DISCOVERIES_ID** : récupérer en arrière-plan jusqu'à **10 stations** (plus `topvote` global, mais une recherche par `country` triée par `clickcount` desc, `hidebroken=true`, `limit=10`). Si aucun pays choisi, fallback `topvote?limit=10`.
4. Renommer/adapter `fetchTopStations(int limit)` en `fetchDiscoveries(String country, int limit)` qui parcourt les API mirrors et appelle :
   - avec pays : `/json/stations/search?country=<encoded>&order=clickcount&reverse=true&limit=10&hidebroken=true`
   - sans pays : `/json/stations/topvote?limit=10&hidebroken=true`
5. Conserver toute la logique de lecture, file d'attente, navigation next/prev (inchangée — la priorité Favoris reste valable).

## Changements côté plugin Capacitor

`android-auto/RadioAutoPlugin.java` : ajouter une méthode `setDiscoveriesCountry(PluginCall call)` qui :
- lit `country` depuis l'appel,
- l'écrit dans `RadioAutoPrefs` sous la clé `discoveries_country`,
- appelle `RadioBrowserService.updateDiscoveries()` (nouvelle méthode statique) pour notifier le service via `notifyChildrenChanged(DISCOVERIES_ID)` si l'instance tourne.

`src/plugins/RadioAutoPlugin.ts` :
- Ajouter `setDiscoveriesCountry(options: { country: string }): Promise<void>` à l'interface.
- Ajouter une fonction wrapper `setDiscoveriesCountryNative(country: string)` (no-op hors Android natif).

## UI : choix du pays dans les Réglages

Dans `src/pages/SettingsPage.tsx`, **sous la section Android Auto existante** :

- Ajouter un bloc « **Pays pour les Découvertes Android Auto** » avec :
  - Un `Select` listant les pays disponibles (utiliser `getCountries()` de `RadioService.ts` déjà présent ; option par défaut « Monde entier » → valeur vide).
  - Persistance dans `localStorage` sous la clé `radiosphere_aa_discoveries_country` + appel à `setDiscoveriesCountryNative()` à chaque changement.
  - Une petite phrase d'aide : « Le menu Découvertes affichera 10 stations populaires de ce pays dans Android Auto. »

Pré-remplir avec le pays détecté par `detectUserCountry()` (`src/utils/geoLocation.ts`) si aucune valeur n'a encore été choisie, mais sans l'écrire automatiquement (juste comme valeur par défaut affichée).

## i18n

Ajouter dans `src/i18n/translations.ts` pour les 8 langues les clés :
- `settings.aaDiscoveriesTitle` → "Découvertes Android Auto"
- `settings.aaDiscoveriesCountryLabel` → "Pays utilisé pour les découvertes"
- `settings.aaDiscoveriesHint` → "10 stations populaires de ce pays seront proposées dans Android Auto."
- `settings.aaDiscoveriesWorldwide` → "Monde entier"

## Versionning

- Bumper la version : `1.3.1` → **`1.3.2`**.
- Mettre à jour : `package.json`, `public/version.json`, l'affichage dans `SettingsPage.tsx` (« RadioSphere.be v1.3.2 »), `VERSIONS.md`, `.lovable/changelog.md`, `about.md` / `public/about.md`.
- Créer un nouveau script de déploiement `radiosphere_v1_3_2.ps1` (copie de `radiosphere_v1_3_1.ps1` avec le numéro de version mis à jour).
- Ajouter un commentaire en tête de `RadioBrowserService.java` (`v1.3.2: Replaced Top Stations menu with country-filterable Discoveries (10 max).`).

## Mémoire projet

Ajouter une mémoire `mem://features/android-auto-discoveries` documentant : 3 menus dans l'ordre Favoris → Récents → Découvertes, Découvertes = 10 stations max filtrables par pays via Réglages, clé `discoveries_country` dans `RadioAutoPrefs`.

## Notes pour l'utilisateur

Après déploiement, il faudra `npx cap sync android` puis recompiler l'APK pour que les changements natifs Java prennent effet (le code Java dans `android-auto/` est copié vers `android/app/src/main/java/com/fhm/radiosphere/` lors de la synchro).
