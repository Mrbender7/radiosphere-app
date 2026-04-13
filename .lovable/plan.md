

## Modification de la TimeBack Machine : limites Standard vs Premium

### Changement de logique

Actuellement, la TimeBack Machine est **entierement verrouillée** pour les utilisateurs non-premium. La nouvelle logique :

- **Standard** : accès libre, mais limité a **60 secondes** (seek-back ET enregistrement)
- **Premium** : seek-back jusqu'a 300s (5 min, inchange), enregistrement jusqu'a **1800 secondes** (30 min)
- Quand un utilisateur standard atteint 60s, un toast s'affiche pour l'inviter a passer Premium

### Fichiers modifies

| Fichier | Modification |
|---|---|
| `src/contexts/StreamBufferContext.tsx` | Accepter `isPremium` en parametre, auto-stopper l'enregistrement a la limite (60s ou 1800s), exposer `maxRecordingSeconds` et `maxSeekSeconds` |
| `src/components/TimebackMachine.tsx` | Retirer le blocage total du bouton REC pour les non-premium, plafonner le seek-back a `maxSeekSeconds`, afficher les limites dans l'UI |
| `src/components/FullScreenPlayer.tsx` | Retirer le verrouillage total de la TBM (opacity/grayscale/blocage au clic), la rendre accessible a tous |
| `src/i18n/translations.ts` | Ajouter les cles pour le toast de limite atteinte (5 langues) |

### Detail des modifications

**1. StreamBufferContext** -- Limites dynamiques
- Ajouter `isPremium` via `usePremium()` dans le provider
- Constantes : `STANDARD_LIMIT = 60`, `PREMIUM_BUFFER_LIMIT = 300`, `PREMIUM_RECORDING_LIMIT = 1800`
- Buffer max bytes adapte : standard ~60s de buffer, premium 5min
- Auto-stop de l'enregistrement quand `recordingDuration` atteint la limite, avec toast d'upsell pour les standard
- Exposer `maxSeekSeconds` et `maxRecordingSeconds` dans le contexte

**2. TimebackMachine** -- UI adaptee
- Retirer le `if (!isPremium) return` du bouton REC : tout le monde peut enregistrer
- Plafonner `handleRewind` a `maxSeekSeconds`
- Afficher la limite max dans l'indicateur de buffer (ex: "Buffer: 0:45 / 1:00" pour standard)
- Afficher la limite max d'enregistrement sous le timer REC

**3. FullScreenPlayer** -- Acces universel
- Retirer `opacity-40 grayscale` et le blocage `toast.error` au clic sur le bouton TBM
- Retirer le badge "Premium" superpose
- Garder l'indicateur d'enregistrement actif

**4. Traductions** -- Nouvelles cles
- `player.standardLimitReached` : "Limite de 60s atteinte. Passez a Premium pour 30 minutes d'enregistrement !"
- `player.standardSeekLimit` : "Limite de recul atteinte. Passez a Premium pour 5 minutes de retour en arriere !"
- En FR, EN, ES, DE, JA

