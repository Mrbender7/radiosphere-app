

## Plan : Collections personnalisées de Favoris + Sélection Android Auto

### 1. Évolution du modèle de données

**`src/types/radio.ts`** — Étendre `RadioStation` avec deux propriétés optionnelles :
```ts
collectionName?: string;   // Nom de la collection personnalisée
isAndroidAuto?: boolean;   // Flag de synchro avec la voiture (défaut: false)
```

Ces champs sont optionnels pour rester rétrocompatibles avec les favoris déjà stockés en `localStorage` (clé `radioflow_favorites`) et avec les imports/exports CSV existants.

**`src/hooks/useFavorites.ts`** — Ajouter deux nouvelles méthodes :
- `updateFavoriteMeta(id, { collectionName?, isAndroidAuto? })` : met à jour ces deux champs sans toucher au reste.
- `getCollections()` (dérivé/`useMemo` côté contexte) : retourne la liste dédupliquée des `collectionName` non vides.

La logique de tri alphabétique et `importFavorites` reste inchangée. Lors de l'import, si la station existante a déjà un `collectionName`/`isAndroidAuto`, on les conserve (ne pas les écraser avec `undefined`).

**`src/contexts/FavoritesContext.tsx`** — Exposer `updateFavoriteMeta` et `collections` via le contexte.

### 2. Pont natif Android Auto (point critique)

**`src/contexts/FavoritesContext.tsx`** — Modifier l'effet de synchro :
```ts
useEffect(() => {
  const autoStations = favorites.filter(s => s.isAndroidAuto === true);
  syncFavoritesToNative(autoStations);
}, [favorites]);
```

Seules les stations explicitement marquées `isAndroidAuto: true` sont envoyées au plugin `RadioAutoPlugin.syncFavorites`. Le reste des favoris web n'est jamais transmis à la voiture. La synchro des `recents` reste inchangée.

Aucune modification du code Java natif n'est requise : la couche native continue de recevoir un `JSON.stringify(stations)`, simplement avec une liste pré-filtrée.

### 3. UI — Page Favoris (`src/pages/LibraryPage.tsx`)

**Pills de filtrage** au-dessus de la liste des favoris (sous les contrôles de tri existants alphabet/pays/genre) :
- `Toutes` (état par défaut, sélectionné)
- Une pill par `collectionName` unique extrait des favoris (générée dynamiquement, triée alphabétiquement)
- Pill spéciale `🚗 Android Auto` avec icône `Car` (lucide-react), affichant uniquement `favorites.filter(s => s.isAndroidAuto)`

Style : pills arrondies (`rounded-full`), gradient brand quand actives (`from-primary to-accent`), `bg-foreground/5` quand inactives. Scroll horizontal (`overflow-x-auto`) pour gérer un grand nombre de collections, comme les autres `ScrollableRow` du projet.

État local `activeCollection: string | "all" | "android-auto"` qui filtre la liste affichée. Compatible avec les modes de tri existants (alphabet/pays/genre).

### 4. UI — Édition d'un favori

Création d'un nouveau composant **`src/components/FavoriteEditModal.tsx`** (basé sur `Dialog` shadcn) déclenché depuis :
- Un bouton "menu" (icône `MoreVertical`) ajouté sur chaque carte favori dans `LibraryPage` (visible uniquement quand la station est en favori).

Contenu de la modale :
- **Nom de collection** : `Input` shadcn avec auto-complétion via un `Popover` listant les collections existantes filtrées par la saisie. Saisir un nom inexistant = création implicite. Champ vide = retirer de toute collection.
- **Toggle Android Auto** : composant `Switch` shadcn déjà présent (`src/components/ui/switch.tsx`), libellé `🚗 Synchroniser avec Android Auto`, avec une note explicative courte ("Cette station apparaîtra dans l'interface voiture").
- Boutons `Annuler` / `Enregistrer`.

À la sauvegarde, appel à `updateFavoriteMeta(stationId, { collectionName, isAndroidAuto })` puis fermeture. Toast de confirmation (`useToast`).

### 5. i18n

Ajouter les clés suivantes dans `src/i18n/translations.ts` pour les 9 langues supportées (FR/EN principales, autres = même chaîne EN par défaut, alignement avec la pratique existante du projet) :
- `favorites.filterAll`
- `favorites.filterAndroidAuto`
- `favorites.editFavorite`
- `favorites.collectionName`
- `favorites.collectionPlaceholder`
- `favorites.androidAutoToggle`
- `favorites.androidAutoHint`
- `favorites.saved`
- `favorites.cancel`
- `favorites.save`

### 6. Détails techniques

- **Pas de migration localStorage nécessaire** : les nouvelles propriétés étant optionnelles, les anciens favoris sont valides ; ils apparaîtront simplement dans la vue "Toutes" et ne seront pas envoyés à Android Auto tant que l'utilisateur ne les marque pas explicitement.
- **CSV export/import** : `collectionName` et `isAndroidAuto` ne seront PAS ajoutés au CSV dans cette itération (rétrocompatibilité du format CSV utilisateur préservée). À discuter pour une v2 si besoin.
- **Mémoire** : mettre à jour `mem://features/favorites-sorting-v2` (ou créer `mem://features/favorites-collections`) pour documenter le nouveau modèle (collections + flag Android Auto + filtre natif).
- **Performance** : la dérivation des collections se fait via `useMemo` sur la liste de favoris (déjà petite, < quelques centaines).
- **Hiérarchie z-index** : la `FavoriteEditModal` utilise le `Dialog` shadcn standard (z-50), sous l'`UpdateModal` (z-110), au-dessus du MiniPlayer/BottomNav (z-30).

### Fichiers impactés

- **Modifié** : `src/types/radio.ts` (interface `RadioStation`)
- **Modifié** : `src/hooks/useFavorites.ts` (méthode `updateFavoriteMeta`)
- **Modifié** : `src/contexts/FavoritesContext.tsx` (filtre Android Auto + expose `collections` & `updateFavoriteMeta`)
- **Modifié** : `src/pages/LibraryPage.tsx` (pills de filtrage + bouton menu sur carte)
- **Créé** : `src/components/FavoriteEditModal.tsx`
- **Modifié** : `src/i18n/translations.ts` (nouvelles clés)
- **Mémoire** : nouvelle entrée `mem://features/favorites-collections` + mise à jour de l'index

