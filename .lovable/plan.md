

## Plan : Monetisation v1 — Redefinition Premium, Modale Testeurs, Preparations

### 1. Mettre a jour la liste des fonctionnalites Premium

**Fichiers** : `src/pages/SettingsPage.tsx`, `src/pages/PremiumPage.tsx`, `docs/PREMIUM_ROADMAP.md`

- Retirer Android Auto et Chromecast de la liste `premiumFeatures`
- Garder uniquement : Minuteur, TimeBack Machine (5 min), Enregistrement
- Mettre a jour la roadmap en consequence

### 2. Mettre a jour les traductions

**Fichier** : `src/i18n/translations.ts` (5 langues)

- Ajouter les cles pour la modale testeurs :
  - `tester.modalTitle` : titre de la modale
  - `tester.modalMessage` : le message de remerciement (avec mention du code promo Google Play et email)
  - `tester.sendEmail` : label du bouton mailto
  - `tester.close` : bouton fermer
  - `tester.menuButton` : "MESSAGE AUX TESTEURS" (pour le menu Premium)
- Retirer les cles `premium.androidAuto`, `premium.androidAutoDesc`, `premium.chromecast`, `premium.chromecastDesc` de la liste affichee (on peut les garder dans les traductions pour compatibilite)

### 3. Creer la modale testeurs

**Fichier** : `src/components/TesterThankYouModal.tsx`

- Design elegant dark/premium avec emoji cadeau
- Message traduit dans la langue selectionnee
- Bouton `mailto:info@radiosphere.be?subject=Code%20Premium%20Radio%20Sphere`
- Bouton "Fermer" bien visible
- Affichage conditionnel via localStorage avec cle versionnee (ex: `radiosphere_tester_modal_v1.1`) — ne s'affiche qu'une fois par version
- La modale se ferme et persiste la cle dans localStorage

### 4. Integrer la modale dans Index.tsx

**Fichier** : `src/pages/Index.tsx`

- Au montage, verifier si `localStorage.getItem("radiosphere_tester_modal_v1.1")` est absent
- Si absent, afficher `TesterThankYouModal`
- A la fermeture, ecrire la cle dans localStorage

### 5. Ajouter le bouton "MESSAGE AUX TESTEURS" dans la section Premium des reglages

**Fichier** : `src/pages/SettingsPage.tsx`

- Ajouter un bouton stylise sous la section Premium qui ouvre la meme modale `TesterThankYouModal`
- Le bouton est toujours visible (pas conditionne au premium)

### 6. Premium reste ouvert (pas de verrouillage)

- `isPremium` reste force a `true` via `PremiumContext.tsx` (aucun changement)
- Preparer les gardes `if (!isPremium)` sur les boutons TimeBack, Enregistrement et Minuteur (deja en place pour le minuteur, a verifier/ajouter pour les autres)

### Details techniques

- Cle localStorage versionnee : `radiosphere_tester_modal_v1.1` — pour les prochaines versions, incrementer le suffixe pour reafficher si besoin
- La modale utilise les composants `Dialog` existants de shadcn/ui
- Le bouton mailto ouvre le client email natif sur Android via Capacitor

