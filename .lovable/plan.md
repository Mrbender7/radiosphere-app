
## Plan : Modale "Nouveauté Premium"

### 1. Nouveau composant `src/components/PremiumNewsModal.tsx`

Modale shadcn `Dialog` qui s'affiche **une seule fois** pour les utilisateurs Premium après cette mise à jour.

**Logique d'affichage** :
- Clé localStorage : `radiosphere_premium_news_v1_3_seen` (versionnée pour pouvoir réutiliser le pattern à l'avenir).
- Hook `useEffect` au montage : si `isPremium === true` ET clé absente → ouvre la modale après un petit délai (800ms) pour ne pas casser le démarrage.
- Si `isPremium === false` (utilisateur standard) → ne fait rien, ne marque rien (s'il devient Premium plus tard, il verra la news à ce moment-là).
- Bouton "C'est génial !" → ferme la modale + écrit la clé dans localStorage.
- Fermeture via croix ou overlay → écrit aussi la clé (marquée comme vue).

**Contenu** (toutes traductions via `t()`) :
- Header : icône `Sparkles` (Lucide) dans un cercle avec gradient brand bleu→violet + titre "Nouveauté pour vous !".
- Message principal : "Votre privilège Premium évolue : vous pouvez désormais enregistrer vos émissions préférées jusqu'à **30 minutes** !" — avec icône `Timer` à gauche.
- Section langues : "De nouvelles langues ont été ajoutées :" suivie d'une rangée de drapeaux 🇨🇳 🇳🇱 🇹🇼 🇸🇦 (avec libellés courts : 中文, Nederlands, 國語, العربية).
- Section rating : "Si vous appréciez l'app, merci de la noter !" + petit bouton secondaire "⭐ Noter l'app" qui ouvre le Play Store (`market://details?id=com.fhm.radiosphere`, fallback `https://play.google.com/store/apps/details?id=com.fhm.radiosphere`) via `@capacitor/browser`.
- Bouton principal "C'est génial !" (full width, gradient brand).

**Design** :
- `DialogContent` max-w-md, bg-card avec border subtile.
- Icône principale dans un cercle 56×56 avec gradient brand + glow.
- Espacement aéré (space-y-4), texte centré sur mobile.
- Compatible RTL automatiquement (utilise `ms-/me-` au besoin, le `dir="rtl"` est déjà appliqué sur `<html>`).

### 2. Intégration dans `src/pages/Index.tsx`

- Importer `PremiumNewsModal` et le placer **à l'intérieur du `PremiumProvider`** (pour accéder à `usePremium()`).
- Rendu inconditionnel au même niveau que `MiniPlayer` / `BottomNav` : la modale gère elle-même sa logique d'ouverture.
- Ne pas afficher pendant `showWelcome` (l'onboarding) — le composant vérifiera via une prop optionnelle ou simplement il sera monté après que `showWelcome === false`.

### 3. Traductions `src/i18n/translations.ts`

Ajouter 7 nouvelles clés dans les 9 langues (fr, en, es, de, ja, nl, zh-CN, zh-TW, ar) :
- `premiumNews.title` — "Nouveauté pour vous !" / "New for you!" / "¡Novedad para ti!" / "جديد لك!" …
- `premiumNews.recordingMessage` — message principal mentionnant 30 minutes (mettre **30 min** en gras via markdown simple ou un span dédié).
- `premiumNews.languagesTitle` — "De nouvelles langues ont été ajoutées :" / etc.
- `premiumNews.ratingMessage` — "Si vous appréciez l'app, merci de bien vouloir la noter."
- `premiumNews.ratingButton` — "⭐ Noter l'app" / "Rate the app" / "قيّم التطبيق"
- `premiumNews.closeButton` — "C'est génial !" / "Awesome!" / "رائع!"

Pour le message de recording, utiliser un placeholder `{minutes}` remplacé côté composant pour mettre les "30 min" en valeur visuelle (gras + couleur primary).

### 4. Détails techniques

- Ouverture du Play Store : utiliser `Browser.open({ url })` de `@capacitor/browser` (déjà installé d'après mémoire `mem://technical/external-links`).
- Pas de modification au `PremiumProvider` : la modale lit juste `usePremium()`.
- Pas de modification au script PowerShell de déploiement.

### 5. Fichiers touchés

- `src/components/PremiumNewsModal.tsx` (nouveau)
- `src/pages/Index.tsx` (intégration)
- `src/i18n/translations.ts` (7 clés × 9 langues)
