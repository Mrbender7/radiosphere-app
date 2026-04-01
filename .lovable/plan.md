

## Analyse du problème Google Play Billing

### Constat

Le script de build actif (`radiosphere_v1_2_1b.ps1`) déclare déjà `com.android.billingclient:billing:7.1.0` — conforme à l'exigence ≥ 7.0.0.

Le message de Google signifie probablement que **l'AAB actuellement publié sur le Play Store a été compilé avec une version antérieure** (6.1.0, présente dans les anciens scripts archivés).

### Solution rapide (sans changement de code)

Reconstruire et republier l'app avec le script actuel (`radiosphere_v1_2_1b.ps1`) qui utilise déjà 7.1.0. Incrémenter `$VersionCode` (actuellement 8 → 9) et publier le nouvel AAB.

### Solution recommandée — Upgrade vers Billing v8

Google recommande la v8 pour les dernières fonctionnalités de monétisation. Changements nécessaires :

1. **`radiosphere_v1_2_1b.ps1`** — Gradle dependency  
   Remplacer `com.android.billingclient:billing:7.1.0` par `com.android.billingclient:billing:8.0.0` et incrémenter `$VersionCode` à 9.

2. **`radiosphere_v1_2_1b.ps1`** — BillingPlugin.java (embedded in script)  
   L'API Billing v8 change certaines signatures :
   - `enablePendingPurchases(PendingPurchasesParams)` reste identique (introduit en v7, stable en v8)
   - Vérifier la compatibilité des callbacks `PurchasesUpdatedListener` et `queryPurchasesAsync` (stables entre v7 et v8)
   - Pas de breaking change majeur entre 7.1.0 et 8.0.0 pour le use-case actuel (one-time purchase)

3. **Aucun changement côté TypeScript** — `src/plugins/BillingPlugin.ts` et `src/contexts/PremiumContext.tsx` restent inchangés car l'interface Capacitor ne change pas.

### Fichiers modifiés

| Fichier | Modification |
|---|---|
| `radiosphere_v1_2_1b.ps1` | `$VersionCode` 8→9, billing 7.1.0→8.0.0 |

### Ce qui ne change pas
- Aucune modification de l'interface graphique
- Aucune modification des fichiers TypeScript
- Le `BillingPlugin.java` embarqué dans le script reste fonctionnellement identique

