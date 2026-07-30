## Plan : renforcer le pare-feu contenu (option 2)

### Objectif
Étendre la liste noire du module `src/services/contentFilter.ts` avec les variantes orthographiques des groupes déjà listés et les organisations connexes signalées, sans casser le filtrage des stations légitimes.

### 1. Mise à jour de `src/services/contentFilter.ts`

Dans `BASE_BLOCKLIST` :

**A. Variantes orthographiques des groupes existants**
- `hezbollah` → ajouter `hizballah`, `hezballah`, `hizbullah`, `hezb Allah`
- `hamas` → ajouter `khamas`, `hammas`, `hamasradio`
- `isis` → ajouter `islamic state`, `dawla islamia`, `daech`
- `al-qaeda` / `alqaeda` → ajouter `qaida`, `alkaida`, `al-qaida`

**B. Groupes connexes**
- `al-shabaab`
- `boko haram`
- `jabhat al-nusra`
- `tahrir al-sham`
- `ansar al-islam`
- `ansar al-sharia`
- `lashkar-e-taiba`
- `jaish-e-mohammed`

**C. Termes génériques à fort signal (avec prudence)**
- `mujahideen`
- `takfiri`

**D. Regex ciblées**
- Conserver `/\bal[\s-]?nour\b/i`
- Ajouter des regex avec word boundaries pour les acronymes courts à risque de faux positifs :
  - `/\bhts\b/i` (Tahrir al-Sham / Hayat Tahrir al-Sham)

Les termes longs et composites seront ajoutés en version normalisée sans espaces/tirets (`alshabaab`, `bokoharam`, etc.) pour matcher le résultat de `normalizeText`.

### 2. Mise à jour des tests

Dans `src/test/contentFilter.test.ts` :
- Ajouter des cas `it.each` pour les nouvelles variantes (Hezbollah/Hamas/ISIS/Al-Qaeda).
- Ajouter des cas pour les groupes connexes (Al-Shabaab, Boko Haram, etc.).
- Ajouter un cas pour s'assurer qu'une station légitime contenant un sous-fragment ambigu n'est pas bloquée (ex. vérifier qu'on ne bloque pas à tort).

### 3. Vérification

- Lancer `bunx vitest run src/test/contentFilter.test.ts` pour valider que tous les tests passent.
- Vérifier que le build TypeScript passe (`tsgo` ou `bun run build`).

### 4. Documentation / mémoire

- Ajouter une entrée mémoire (ou mettre à jour la checklist Google Play existante) pour documenter que la v1.5.1 intègre un renforcement du filtre de modération.

### Livrables
- `src/services/contentFilter.ts` : blocklist enrichie.
- `src/test/contentFilter.test.ts` : tests couvrant les nouveaux cas.
- Mémoire projet mise à jour avec le rappel Play Store.