# Égaliseur 8 bandes Premium

## Objectif
Ajouter un égaliseur graphique 8 bandes, réservé aux membres Premium, accessible depuis le mini-player, le player plein écran et la carte Premium des réglages. L'utilisateur dispose de 8 curseurs manuels pour ajuster chaque bande de fréquence.

## Ce qui sera livré
- Un traitement audio réel via Web Audio API connecté à l'élément audio global `globalAudio`.
- Une fenêtre/modale "Égaliseur" avec :
  - Un toggle global On/Off.
  - 8 curseurs verticaux de gain (-12 dB à +12 dB).
  - Un bouton "Réinitialiser" (flat).
- Un accès rapide depuis le `MiniPlayer` et le `FullScreenPlayer` (bouton EQ).
- Un raccourci dans la section Premium de `SettingsPage`.
- Persistance des réglages par bande dans `localStorage`.
- Traductions pour les 16 langues supportées.

## Approche technique

### Chaîne audio
```text
HTMLAudioElement (globalAudio)
  -> MediaElementAudioSourceNode
  -> BiquadFilterNode bande 1 (peaking, 60 Hz)
  -> BiquadFilterNode bande 2 (peaking, 170 Hz)
  -> ...
  -> BiquadFilterNode bande 8 (peaking, 12 kHz)
  -> GainNode master
  -> AudioContext.destination
```
- Filtres de type `peaking`, facteur Q = 1.4.
- Fréquences : 60 Hz, 170 Hz, 310 Hz, 600 Hz, 1 kHz, 3 kHz, 6 kHz, 12 kHz.
- Le gain de chaque filtre est lié au curseur correspondant.

### Gestion du contexte audio
- Création d'un `AudioContext` unique au premier besoin.
- `createMediaElementSource(globalAudio)` une seule fois.
- Sur mobile, le contexte est souvent suspendu jusqu'à une interaction utilisateur : tentative de `resume()` au play et à l'ouverture de l'égaliseur.
- Lorsque l'égaliseur est désactivé, les filtres sont bypassés (gain 0 dB) mais la chaîne reste connectée, ou un gain master de 1 est conservé selon la solution la plus stable.

### Gestion des erreurs
- Si `createMediaElementSource` échoue (CORS, contexte déjà connecté), l'application bascule en mode dégradé : égaliseur désactivé, message toast informant l'utilisateur.
- L'égaliseur n'est jamais bloquant pour la lecture radio.

## UI / UX

### Fenêtre égaliseur
- Modale pleine largeur en bas d'écran (style sheet), hauteur ~55 % de l'écran.
- En-tête : titre "Égaliseur", toggle On/Off, bouton fermer.
- Corps : 8 curseurs verticaux alignés, chacun étiqueté avec sa fréquence (60 Hz, 170 Hz, etc.).
- Pied : bouton "Réinitialiser" (remet tous les curseurs à 0 dB).
- Affichage d'un badge "Premium" si l'utilisateur n'est pas premium (section grisée).

### Accès
- `MiniPlayer` : bouton EQ à côté du cœur (visible uniquement si Premium).
- `FullScreenPlayer` : bouton EQ dans la zone de contrôle, symétrique au TimeBack Machine.
- `SettingsPage` : nouvelle ligne dans la carte Premium, avec icône EQ, visible uniquement si Premium.

### Thème premium
- En thème Premium Obsidian Aurora, la fenêtre reprend le verre dépoli, les reflets et la bordure lumineuse.
- En thème standard, style cohérent avec les modales existantes.

## Fichiers concernés
- `src/contexts/EqualizerContext.tsx` (nouveau) : état, logique Web Audio, persistance.
- `src/components/EqualizerModal.tsx` (nouveau) : UI de la fenêtre égaliseur.
- `src/components/MiniPlayer.tsx` : ajout du bouton EQ.
- `src/components/FullScreenPlayer.tsx` : ajout du bouton EQ.
- `src/pages/SettingsPage.tsx` : ajout du raccourci dans la carte Premium.
- `src/App.tsx` : envelopper l'application avec `EqualizerProvider`.
- `src/i18n/translations.ts` : ajout des clés `equalizer.*` pour les 16 langues.
- `src/index.css` : styles des curseurs verticaux et de la modale.

## Risques et atténuations
- **CORS sur certains flux cross-origin** : certains streams peuvent refuser `createMediaElementSource`. Atténuation : try/catch, message utilisateur, lecture non affectée.
- **Contexte audio suspendu sur mobile** : appeler `resume()` sur interaction utilisateur.
- **Connexion multiple à la même source** : `createMediaElementSource` ne peut être appelé qu'une fois par élément audio. Atténuation : créer la source une seule fois et la stocker dans une référence globale.
- **Compatibilité WebView Android** : Web Audio API est supporté depuis Android 5.0 (WebView 36+). Aucun risque majeur.

## Tests de validation
- Vérifier que l'égaliseur s'ouvre depuis les 3 points d'accès.
- Vérifier que les curseurs modifient effectivement le rendu sonore.
- Vérifier que l'égaliseur est masqué/bloqué pour les non-Premium.
- Vérifier que les réglages persistent après rechargement.
- Vérifier que la lecture continue si l'égaliseur échoue à s'initialiser.
