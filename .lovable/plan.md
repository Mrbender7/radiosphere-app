
## Plan : Support arabe + RTL + détection langue dès l'accueil

### 1. Ajout de la langue arabe (i18n)

**`src/i18n/translations.ts`**
- Étendre le type : `Language = "fr" | "en" | "es" | "de" | "ja" | "nl" | "zh-CN" | "zh-TW" | "ar"`
- Ajouter dans `LANGUAGE_OPTIONS` : `{ value: "ar", flag: "🇸🇦", label: "العربية" }`
- Ajouter un bloc complet `ar: { ... }` (~220 clés) traduit en arabe, incluant le dictionnaire fourni : Accueil (الرئيسية), Recherche (بحث), Favoris (المفضلة), Réglages (الإعدادات), Récemment lu (الإذاعات الأخيرة), TimeBack Machine (آلة الزمن), Toutes les radios (جميع الإذاعات), Langue (اللغة), etc.

**`src/i18n/languageNames.ts`**
- Ajouter une entrée `ar` dans chaque mapping existant (arabic, chinese, english, french, german, japanese, mandarin, portuguese, spanish).

### 2. Détection RTL & application du `dir`

**`src/contexts/LanguageContext.tsx`**
- Ajouter `RTL_LANGUAGES = new Set<Language>(["ar"])` exporté + helper `isRTL(lang)`.
- `useEffect` qui applique sur `document.documentElement` : `dir = "rtl"|"ltr"` et `lang = language` à chaque changement.
- Étendre `detectInitialLanguage` : `if (nav?.startsWith("ar")) return "ar"`.

### 3. Détection de la langue dès la WelcomePage

**`src/pages/WelcomePage.tsx`**
- Importer et appliquer la même logique `detectInitialLanguage` (déjà partiellement présente côté contexte) afin que la langue **présélectionnée** dans le sélecteur du Welcome corresponde à la langue système (incluant `ar`, `nl`, `zh-CN/TW`, `de`, `es`, `ja`, `fr`).
- Utiliser `useTranslation()` pour que les libellés du Welcome (titre, boutons "Continuer", permissions) soient affichés dans la langue détectée dès le chargement, et non en anglais par défaut.
- `useEffect` local qui applique `document.documentElement.dir` selon la langue sélectionnée pendant l'onboarding (avant validation finale), pour aperçu RTL immédiat.
- Ajouter le drapeau 🇸🇦 / "العربية" dans le sélecteur (auto via `LANGUAGE_OPTIONS`).

### 4. Typographie arabe

**`src/index.css`**
- Importer Noto Sans Arabic (Google Fonts).
- Règles :
  ```css
  html[dir="rtl"] body { font-family: 'Noto Sans Arabic', 'Inter', sans-serif; text-align: right; }
  html[dir="rtl"] .rtl-flip { transform: scaleX(-1); }
  ```

### 5. Inversion d'icônes directionnelles

Appliquer `className="rtl-flip"` aux icônes **directionnelles** uniquement (ChevronRight/Left, ArrowLeft, ArrowRight) dans :
- `WelcomePage.tsx` (bouton Continuer)
- `FullScreenPlayer.tsx` (bouton fermer/back)
- `SettingsPage.tsx` (chevrons des sous-sections)
- `HomePage.tsx` (chevron "+10 favoris")
- `BottomNav.tsx` (rien à inverser : icônes symétriques)

**Ne PAS inverser** : Play, Pause, Square (Stop), Circle (REC), Rewind, FastForward, Volume, Heart, Cast — universels.

### 6. Marges/paddings logiques

Sur les composants visibles à l'utilisateur (BottomNav, SettingsPage, SearchPage, WelcomePage, MiniPlayer, FullScreenPlayer, TimebackMachine, HomePage), remplacer ciblément :
- `ml-X` → `ms-X`, `mr-X` → `me-X`
- `pl-X` → `ps-X`, `pr-X` → `pe-X`
- `text-left` → `text-start`, `text-right` → `text-end` quand pertinent

Tailwind v3 supporte ces utilitaires logiques nativement avec `dir="rtl"`.

### 7. TimeBack Machine — slider RTL

**`src/components/TimebackMachine.tsx`**
- Lire `language` via `useTranslation()`, calculer `const isRtl = language === "ar"`.
- Inverser positionnement absolu : `style={{ left: isRtl ? "auto" : `${cursorPct}%`, right: isRtl ? `${cursorPct}%` : "auto" }}` pour le thumb et les barres remplies.
- Inverser direction des gradients (`bg-gradient-to-l` au lieu de `bg-gradient-to-r`) en RTL.
- Inverser l'ordre visuel des labels (LIVE à gauche, `-${time}` à droite) via `flex-row-reverse` conditionnel.
- Boutons transport (Rewind/FastForward) **non inversés** (cohérence cassette physique universelle).

### 8. Sélecteurs de langue

- **WelcomePage** et **SettingsPage** : ajout automatique via `LANGUAGE_OPTIONS`.
- **SearchPage** filtre langues : `"arabic"` déjà présent dans `LANGUAGES`, le mapping `ar` sera ajouté à `languageNames.ts`.

### 9. PowerShell de déploiement

Aucune modification nécessaire (`radiosphere_v1_2_1b.ps1`) — changements 100% web (TS/CSS), font arabe via CDN.

### 10. Mémoire

- Mettre à jour `mem://technical/i18n-architecture` : passage à 9 langues dont l'arabe RTL.
- Créer `mem://style/rtl-support` : règles RTL (utilitaires logiques `ms-/me-`, classe `.rtl-flip`, font Noto Sans Arabic, `dir` appliqué sur `<html>`, exceptions icônes média).

### Fichiers touchés
- `src/i18n/translations.ts` (type + bloc `ar` + LANGUAGE_OPTIONS)
- `src/i18n/languageNames.ts` (colonne `ar`)
- `src/contexts/LanguageContext.tsx` (détection ar + effet `dir`)
- `src/index.css` (font + `.rtl-flip`)
- `src/pages/WelcomePage.tsx` (détection langue système + traductions actives + dir local)
- `src/components/TimebackMachine.tsx` (slider RTL)
- `src/pages/SettingsPage.tsx`, `src/components/FullScreenPlayer.tsx`, `src/pages/HomePage.tsx` (flip chevrons + utilitaires logiques)
