# Vidéo « Happy New Year » de Hiro & Hira (9:16)

## Ce que tu obtiendras
Une courte vidéo verticale pour les réseaux sociaux : Hiro et Hira devant la tour Eiffel illuminée de nuit, qui souhaitent la bonne année, suivie de l'outro animée complète.

```text
00:00 – 00:03   Hiro (lunettes 2027) et Hira côte à côte, tour Eiffel de nuit derrière eux
                Hiro : « We hope you are all having a great moment! »
00:03 – 00:05   Hiro & Hira ensemble, enthousiastes : « Happy New Year! »
                Les feux d'artifice éclatent derrière la tour
00:05 – 00:07   Ils saluent en souriant, feux d'artifice en continu
00:07 – 00:12   Outro animée complète (muette, fondu en entrée et en sortie)
```

Durée : environ 7 s de scène + 5 s d'outro, soit 12 s au total. Si tu veux que les 7–10 s incluent l'outro, je raccourcis la scène à 5 s.

## Étapes

1. **Ajouter les personnages au kit vidéo**
   - Planche de Hiro (déjà dans tes fichiers envoyés), planche de Hira, tête de Hiro aux lunettes 2027 et le selfie Hiro & Hira à Paris comme référence du duo.
   - Le guide du kit précise que Hiro et Hira sont les représentants de la marque et doivent rester strictement identiques à leurs planches.
   - Voix fixées : Haseeb pour Hiro, Jessica pour Hira (déjà noté dans la mémoire du projet).

2. **Créer l'image de départ**
   - Décor généré : tour Eiffel de nuit, lumières dorées, ciel sombre prêt pour les feux d'artifice.
   - Hiro avec ses lunettes dorées 2027, Hira à sa droite, tous deux en sweat noir à radio néon et casque lumineux, cadrés dans la zone de sécurité.
   - Je contrôle l'image face aux planches avant de lancer la vidéo et je la refais si un détail dérive.

3. **Enregistrer les voix**
   - Hiro (Haseeb) : la première phrase, puis « Happy New Year! » sur un ton excité.
   - Hira (Jessica) : « Happy New Year! » sur un ton excité.
   - Les deux « Happy New Year! » sont superposés pour qu'ils parlent ensemble. Aucune musique.

4. **Générer la scène** en 720p (comme le pilote), 7 s, caméra fixe, synchronisation des lèvres, feux d'artifice au moment du « Happy New Year! ».

5. **Assembler** : format 1080×1920, sous-titres dans la zone de sécurité, voix seule, outro complète avec fondus, fichier de sous-titres séparé.

6. **Vérifier** image par image (personnages, lunettes, sous-titres, transition) puis te livrer la vidéo, le fichier de sous-titres et une version sans sous-titres.

## Coût
- Scène de 7 s en 720p : environ 6,5 crédits, plus moins d'un crédit pour l'image de départ, soit environ 7 à 8 crédits.
- Solde actuel : 19,61 crédits. Un premier rendu passe sans souci ; un second essai complet resterait possible mais laisserait peu de marge.

## Points à noter
- Les feux d'artifice auront leur propre son dans la scène générée ; je peux le garder ou livrer la voix seule. Par défaut : voix seule, conformément à ta règle « jamais de musique », avec le bruit des feux d'artifice conservé uniquement s'il est propre.
- L'éclairage nocturne de la tour Eiffel est réputé protégé pour un usage commercial ; je n'ai pas vérifié ce point. Si tu préfères éviter tout risque, je peux prendre un décor de ville festive de nuit sans monument reconnaissable.
- Le texte est repris tel quel ; dans les sous-titres, j'écris « moment! » et « Happy New Year! » sans espace avant le point d'exclamation, comme en anglais.

## Détails techniques
- Fichiers ajoutés dans `marketing/hiro-social-video/` : `characters/hiro-character-sheet.png`, `characters/hira-character-sheet.png`, `characters/hiro-2027-glasses.jpg`, `characters/hiro-hira-duo-reference.jpg` ; `README.md` complété (personnages, voix, gabarit de prompt à deux personnages).
- Voix : ElevenLabs Haseeb `DfyC3OvvfERKzYGchkdL` ; Jessica, identifiant à confirmer dans le compte connecté (attendu `cgSgspJ2msm6clMCkdW9`). Balise `[excited]` avec le modèle v3 si le compte y a accès, sinon `eleven_multilingual_v2` avec un style plus marqué.
- Piste de dialogue unique (Hiro, puis mixage Hiro + Hira) passée en référence audio à Seedance 2.5, image de départ via `--image`, planches via les images de référence si le modèle les accepte avec une image de départ.
- Assemblage avec `assemble.py` existant (outro complète, fondus 0,35 s / 0,40 s, `loudnorm -14 LUFS`).
- Sorties dans `/mnt/documents/videos/radio-sphere/` : `radio-sphere-happy-new-year-2027-9x16.mp4`, `.srt`, et la version sans sous-titres dans `work/`.
