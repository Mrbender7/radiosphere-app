

## Plan : Stratégie Freemium sur les Favoris

### 1. Règles d'accès finales
- **Gratuit** : toggle `🚗 Synchroniser avec Android Auto` actif pour tous (filtre natif déjà en place).
- **Premium** : création / assignation / filtrage de `collectionName`. Les utilisateurs non-Premium voient l'UI mais elle déclenche un paywall.

### 2. Nouveau composant `PremiumPaywallModal`
Création de **`src/components/PremiumPaywallModal.tsx`** :
- Dialog shadcn, style aligné sur `PurchaseSuccessModal` / `PremiumNewsModal` (gradient brand `from-primary to-accent`, icône `Crown` ou `FolderHeart` lucide, glow).
- Titre i18n : "Fonctionnalité Premium" / sous-titre : "Créez et organisez vos collections personnalisées de stations à vie."
- Liste de bénéfices (collections illimitées, TBM 30 min, Sleep Timer).
- Bouton principal : "Débloquer Premium à vie" → appel à `usePremium().purchasePremium()` (qui invoque déjà `BillingPlugin.purchasePremium()` côté natif et gère le fallback web + `PurchaseSuccessModal`).
- Bouton secondaire texte : "Plus tard" → ferme la modale.
- Pas de prix hardcodé (mémoire `Monetization`).
- Props : `open`, `onOpenChange`.

### 3. Modifications `FavoriteEditModal`
- Importer `usePremium`.
- Si `!isPremium` : 
  - Le champ "Collection" (Input + suggestions) est désactivé visuellement (opacity-50, badge `Crown`).
  - Au focus/clic sur le champ ou sur une suggestion : `e.preventDefault()` + ouverture du `PremiumPaywallModal` (état local `paywallOpen`).
  - Le toggle Android Auto reste pleinement fonctionnel.
  - À la sauvegarde, on n'envoie que `isAndroidAuto` (on n'écrase pas un éventuel `collectionName` existant).
- Affichage d'une petite étiquette "Premium" à côté du label de collection pour les utilisateurs non-Premium.

### 4. Modifications `LibraryPage`
- Importer `usePremium`.
- Pills de filtrage de collections personnalisées (`collections.map`) : si `!isPremium`, le clic ouvre le `PremiumPaywallModal` au lieu de filtrer. Visuel : ajout d'une mini-icône `Lock` à droite du nom de la collection. La pill `Toutes` et la pill `Android Auto` restent libres.
- Même comportement de paywall si l'utilisateur tente d'accéder à une collection (cas de figure rare puisque les collections existent uniquement si elles ont été créées par un Premium précédent ou via un downgrade).

### 5. Vérification d'achat au montage
La vérification `BillingPlugin.queryPurchases()` est **déjà** effectuée au montage de `PremiumProvider` (`src/contexts/PremiumContext.tsx`). Aucun appel supplémentaire requis : `usePremium()` reflète l'état réel à l'ouverture des Favoris. On documentera cela dans un commentaire dans `LibraryPage`.

### 6. Mise à jour de la modale d'annonce Premium (`PremiumNewsModal`)
- Bumper la `STORAGE_KEY` : `radiosphere_premium_news_v1_3_seen` → `radiosphere_premium_news_v1_4_collections_seen` pour que les Premium existants revoient la modale une fois.
- Ajouter une nouvelle section dans le corps de la modale (au-dessus de la section "langues", sous la section "recording") :
  - Icône `FolderHeart` (ou `Sparkles` colorée différemment).
  - Texte i18n `premiumNews.collectionsMessage` : "Nouveau privilège Premium : organisez vos favoris en **collections personnalisées** (Disney, Années 80, Jazz du dimanche…) pour les retrouver en un clin d'œil."
- Style identique aux autres rows (`flex items-start gap-3 rounded-lg bg-accent/40 p-3`).

### 7. i18n — nouvelles clés (9 langues)
- `paywall.title` — "Fonctionnalité Premium"
- `paywall.collectionsTitle` — "Collections personnalisées"
- `paywall.collectionsDesc` — "Organisez vos favoris en collections (Disney, Années 80…) accessibles à vie."
- `paywall.benefitCollections` — "Collections personnalisées illimitées"
- `paywall.benefitTBM` — "TimeBack Machine 30 min"
- `paywall.benefitSleep` — "Minuterie de sommeil"
- `paywall.unlockButton` — "Débloquer Premium à vie"
- `paywall.laterButton` — "Plus tard"
- `paywall.lifetimeNote` — "Achat unique, sans abonnement"
- `favorites.premiumBadge` — "Premium"
- `premiumNews.collectionsMessage` — voir §6

### 8. Détails techniques
- **z-index** : `PremiumPaywallModal` = Dialog standard z-50, sous `UpdateModal` (z-110), au-dessus du MiniPlayer.
- **Pas de modification native** : la liste `isAndroidAuto` côté `RadioAutoPlugin` reste accessible à tous, comme exigé.
- **Compatibilité downgrade** : si un utilisateur perd l'état Premium (ou rare cas de désynchro), ses `collectionName` existants restent stockés en localStorage mais l'UI les masque/lock. Il pourra à nouveau les utiliser après réachat. Aucune perte de données.
- **Pas de prix hardcodé** dans la modale paywall (mémoire monétisation respectée).
- **Mémoire à mettre à jour** : 
  - Mise à jour de `mem://features/favorites-collections` pour ajouter "Premium-gated".
  - Mise à jour de `mem://features/premium-model` pour ajouter "Collections personnalisées" dans la liste des avantages.
  - Mise à jour de `mem://features/purchase-celebration-ui` reste inchangée (le flux d'achat est inchangé, on réutilise `usePremium().purchasePremium()`).

### Fichiers impactés
- **Créé** : `src/components/PremiumPaywallModal.tsx`
- **Modifié** : `src/components/FavoriteEditModal.tsx` (lock du champ collection, paywall trigger)
- **Modifié** : `src/pages/LibraryPage.tsx` (pills de collections lockées pour non-Premium)
- **Modifié** : `src/components/PremiumNewsModal.tsx` (nouvelle section collections + nouvelle storage key)
- **Modifié** : `src/i18n/translations.ts` (~10 clés × 9 langues)
- **Mémoire** : update `mem://features/favorites-collections` + `mem://features/premium-model`

