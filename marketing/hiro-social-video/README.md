# Hiro — Modèle de vidéo sociale verticale (9:16)

Kit réutilisable pour les annonces **Radio Sphere** sur Facebook, Instagram Reels, TikTok et YouTube Shorts (`1080×1920`, H.264 `yuv420p`, **voix seule, sans musique de fond**).

## Fichiers conservés tels quels
- `hiro-studio-master.png` — Image maître de Hiro au bureau studio (sans sous-titres). Ne jamais modifier ses traits, son casque, son sweat, sa montre ni le décor.
- `endcard-radio-sphere.png` — Carte de fin fixe (logo Radio Sphere + Hiro en signe V + badge Google Play).
- `outro-radio-sphere.mp4` — Outro animée officielle complète (5 s, rendue muette au montage avec fondu rapide en entrée ~0,35 s et en sortie ~0,40 s).
- `assemble.py` — Script d'assemblage (sous-titres PIL dans la zone de sécurité, normalisation voix `-14 LUFS`, outro complète muette avec fondus rapides début/fin, export `.mp4` + `.srt` UTF-8).

## Règles permanentes
- **Voix officielle de Hiro** : ElevenLabs `Haseeb - Social Media & App` (`voice_id: DfyC3OvvfERKzYGchkdL`, modèle `eleven_multilingual_v2`).
- **Jamais de musique de fond** : toujours livrer uniquement la voix (et du silence sur la carte de fin) afin d'ajouter la piste libre de droits au montage final.
- **Aucune frame noire au démarrage** : Hiro est visible dès `00:00`.
- **Durée cible** : 15 à 25 s max (1 à 2 nouveautés par vidéo) ; pilote court 8–10 s.
- **Zone de sécurité stricte (`1080×1920`)** : marges haut `288 px`, bas `672 px`, gauche `120 px`, droite `192 px` (zone utile `768×960`, `y` entre `288` et `1248`).
- **Sous-titres** : blancs, police Outfit 500, ombre portée douce, centrés dans la zone utile juste sous le buste/les pattes de Hiro, max ~42 caractères par ligne, 2 lignes max + export `.srt` UTF-8.

## Gabarit de prompt pour une nouvelle annonce
Il suffit de remplacer la phrase entre guillemets ci-dessous :

1. Générer la voix ElevenLabs (`DfyC3OvvfERKzYGchkdL`) sur la phrase exacte.
2. Générer le clip Seedance 2.5 (`--image marketing/hiro-social-video/hiro-studio-master.png`, `--set 'reference_audios=["@<voix.mp3>"]'`, `--aspect-ratio 9:16`, `--set camera_fixed=true`, `--set generate_audio=true`) :

```text
No music, BGM, score, instrumental or melody. Keep it completely subtitle-free, no on-screen text, no watermark. Locked-off static camera, vertical 9:16 studio shot of Hiro, the 3D animated Shiba Inu sound specialist sitting at his wooden radio studio desk, visible from the very first frame. Keep Hiro's exact face, fur, eyebrows, glowing blue-purple headphones, black hoodie with glowing neon radio icon, glowing smartwatch, dual studio monitors, broadcast microphone, acoustic panels, and neon ceiling strips completely unchanged. Everything plays at natural real-time 1x speed. Use [Audio1] for Hiro's voice. Speaking directly to the camera with warm, energetic enthusiasm and accurate lip sync, in English Hiro says: "REMPLACER ICI PAR LES RÉPLIQUES EXACTES." He nods naturally, blinks, makes subtle friendly paw gestures above the desk, and finishes with a relaxed smile and paws resting on the desk — no grimace, no zoom. Audio: clean close-mic studio voice of Hiro only, matching [Audio1], no music, BGM, score, instrumental or melody, no sound effects.
```

3. Assembler avec `python3 marketing/hiro-social-video/assemble.py` pour obtenir le `.mp4` `1080×1920` et le `.srt` UTF-8.