

## Plan: Renommage du script PS1 + Système de notification de mise à jour

### Étape 1 — Renommage du script PowerShell
- Renommer `radiosphere_v1_2_1b.ps1` → `radiosphere_v1_3_0.ps1` à la racine du projet.
- Le contenu interne est déjà aligné avec la v1.3.0 (VersionCode 12, VersionName "1.3.0") d'après le dernier diff, donc aucune modification de contenu n'est nécessaire.

### Étape 2 — Fichier de version public
- Créer `public/version.json` avec le contenu :
```json
{
  "latestVersion": "1.3.0",
  "releaseNotes": "Découvrez la nouvelle TimeBack Machine, le nouveau Widget Android et une interface améliorée !",
  "forceUpdate": false
}
```
- Ce fichier sera servi à `/version.json` à la racine de l'app et pourra être mis à jour manuellement à chaque release.

### Étape 3 — Composant `UpdateModal`
- Créer `src/components/UpdateModal.tsx` (TSX, conforme à la stack du projet) basé sur le code fourni.
- Adaptations mineures pour respecter les conventions du projet :
  - Conversion en TypeScript (typage de `updateData` via une interface `VersionInfo`).
  - Utilisation des tokens de couleur du design system (classes `bg-background`, `text-foreground`, `border-primary/30`, gradient brand `from-primary to-accent`) plutôt que des couleurs hardcodées comme `#0F0F13` ou `bg-blue-600`, conformément à la palette mémorisée (gradient bleu→violet `hsl(220,90%,60%)` → `hsl(280,80%,60%)`).
  - Conservation de la logique métier : `sessionStorage.updateModalDismissed`, fetch avec timestamp anti-cache, `localeCompare` numérique, gestion `forceUpdate` (pas de bouton fermer, pas de "Plus tard").
  - Constante `CURRENT_APP_VERSION = "1.3.0"` en haut du fichier avec commentaire de rappel.
  - z-index `z-[110]` pour passer au-dessus du MiniPlayer/BottomNav (z-30) et des modales standards.
  - Lien Play Store ouvert via `window.open` (compatible web et Capacitor) — alternative envisageable : `@capacitor/browser` déjà utilisé dans le projet pour les liens externes (mémoire `external-links`). Je vais utiliser **`@capacitor/browser`** pour cohérence.

### Étape 4 — Intégration dans `App.tsx`
- Importer `UpdateModal` et le monter à l'intérieur de `BrowserRouter`, en frère des `Routes`, pour qu'il s'affiche au-dessus de toute l'app dès le démarrage (incluant la `WelcomePage` d'onboarding).
- Position : tout en bas du `BrowserRouter`, après `<Routes>`, pour garantir qu'il soit rendu par-dessus toutes les couches via son `fixed inset-0 z-[110]`.

### Détails techniques
- Aucune nouvelle dépendance npm — `lucide-react` (`AlertCircle`, `Download`, `X`) et `@capacitor/browser` sont déjà présents.
- Le fichier `public/version.json` sera accessible directement à `/version.json` en prod (Vite copie `public/` à la racine du build).
- L'animation `animate-fade-in-up` sera vérifiée : si elle n'existe pas dans `tailwind.config.ts`, je la remplacerai par `animate-in fade-in zoom-in-95` (déjà utilisée par les modales shadcn du projet).
- Aucune modification du système i18n : les textes de la modale resteront en français (cohérent avec le `releaseNotes` français côté `version.json`). Une extension i18n future pourra être ajoutée si besoin.

### Fichiers impactés
- **Renommé** : `radiosphere_v1_2_1b.ps1` → `radiosphere_v1_3_0.ps1`
- **Créé** : `public/version.json`
- **Créé** : `src/components/UpdateModal.tsx`
- **Modifié** : `src/App.tsx` (import + montage du composant)
- **Mémoire** : mise à jour de `mem://preferences/powershell-scripts` pour refléter le nouveau nom de fichier.

