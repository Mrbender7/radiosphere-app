# Nouveau jeu de 24 visuels Play Store (anglais) + modèle réutilisable

## Objectif
Refaire les 24 visuels en anglais avec l'app telle qu'elle est en 1.8.6, sur le même gabarit que le jeu du 28 décembre (fond sombre, sphère, sur-titre, titre en deux lignes, sous-titre, vraie capture de l'app dans un cadre), et ranger ce gabarit dans le projet pour pouvoir le relancer plus tard (mises à jour, autres langues).

L'application elle-même ne change pas : ni son contenu, ni sa version (1.8.6 – 49).

## Livrables
Quatre archives dans tes Fichiers, six images chacune :

| Catégorie | Taille |
|---|---|
| Téléphone | 1080 × 1920 |
| Tablette 7 pouces | 1080 × 1920 |
| Tablette 10 pouces | 1440 × 2560 |
| Google TV / Android TV | 1920 × 1080 |

Regroupées dans une nouvelle collection « Play Store visuals 1.8.6 (EN) ». L'ancien jeu 1.8.3 (avec Disney / Dpark) reste dans tes Fichiers tant que tu ne demandes pas de le retirer, mais il ne doit plus être envoyé au Play Store.

## Les six écrans proposés

Téléphone et tablettes :

1. **Discover** — « The world's radio. One beautiful app. » : accueil avec les nouvelles stations et la nouvelle sphère pour les radios sans logo.
2. **Now playing** — « Every station, live. Every song, named. » : lecteur plein écran avec les nouveaux boutons Lecture / TimeBack / Égaliseur, le badge Direct, le « i » sur l'artwork, sans barre de volume.
3. **TimeBack Machine** — « Missed that song? Rewind live radio. » : la cassette revue, bobines en rotation.
4. **Station info & replays** (nouveau) — « Know your station. Catch the replays. » : la fiche d'infos ouverte par le « i », et l'encart des podcasts disponibles.
5. **Favorites** — « Your favorites. Your collections. » : collections All, Android Auto, Chill, Jazz, News, Eclectic.
6. **Radio alarm** — « Wake up to your favorite radio. » : réveil et minuterie de sommeil Premium.

Google TV (les podcasts y sont masqués, donc l'écran 4 change) :

1. **Big screen** — « World radio, on your TV. »
2. **Now playing**
3. **TimeBack Machine**
4. **Favorites**
5. **Search** — « Thousands of stations. Found in seconds. »
6. **Song history** — « Loved that song? It's in your history. »

La recherche sort donc du jeu téléphone/tablette pour laisser la place aux infos et replays ; dis-le-moi si tu préfères la garder à la place du réveil.

## Stations et contenu affichés (suggestion de Gemini, appliquée en entier)
- Aucune trace de Radio Disney, Disney Resorts Radio, Dpark, AnimeRadio.de, du tag `disney`, de la collection DISNEY ni du titre d'Alan Menken ; aucune silhouette de Mickey ou de château.
- Uniquement les 18 stations de la liste : BBC Radio 6 Music, BBC World Service, Classic 21, La Première, RTL, France Inter, FIP, KEXP, Radio Paradise, SomaFM Groove Salad, SomaFM Drone Zone, WWOZ, WQXR, NTS, Radio Swiss Jazz, Classic FM, Jazz FM, 80s80s Radio.
- Logos officiels des stations seulement ; aucun visage, animateur, célébrité ni pochette d'album. Si un logo ne se charge pas, la sphère de l'app prend sa place (aucun carré cassé).
- Noms sans débit ni codec ; pays en forme courte (USA, UK, Belgium, France, Germany, Switzerland).
- Lecteur en vedette : **KEXP** en anglais (FIP prévu pour le français), nom court, titre sobre et court, aucun texte coupé au milieu d'un mot.
- Chaque image est relue une par une avant livraison ; un contrôle automatique refuse toute image où apparaît un mot interdit (Disney, Dpark, Anime, « 128k »…).

Remarque : les logos BBC, RTL, etc. restent des marques, mais elles apparaissent comme contenu réel d'une app de radio, ce qui est l'usage normal ; le risque venait surtout des personnages Disney.

## Modèle enregistré pour la suite
Le gabarit de décembre n'avait pas été conservé (il vivait dans un dossier temporaire). Il sera reconstruit depuis l'historique et rangé dans le projet, dans un dossier dédié, avec :
- le gabarit visuel (fond, cadre, typographie Poppins / Inter, dégradé de marque) ;
- la liste des stations de démonstration et leurs règles ;
- les textes des six écrans dans un fichier par langue (anglais maintenant, les 16 autres à ajouter plus tard sans rien retoucher d'autre) ;
- une commande unique qui refait captures, mise en page et archives pour une langue donnée ;
- un court mode d'emploi.

Une note en mémoire rappellera où se trouve ce modèle et les règles de contenu (stations autorisées, rien de Disney), pour les prochaines sessions.

## Détails techniques
- Dossier `scripts/store-screenshots/` : `capture.py` (Playwright sur l'app locale, données injectées dans le stockage du navigateur, réponses Radio Browser et flux audio simulés pour ne montrer que les 18 stations), `render.py` (composition HTML → PNG), `style.css`, `stations.json`, `captions/en.json`, `forbidden.txt`, `README.md`.
- Formats repris du jeu précédent : téléphone `shotw=648, ar=2.0` ; tablette 7" `shotw=820, ar=1.6` ; tablette 10" identique à l'échelle 4/3 ; TV `shotw=1056, ar=0.5625`, mode TV forcé via `tvMode`.
- Sorties et fichiers intermédiaires sous `/tmp/shots`, jamais dans le projet ; PNG en RGB sans transparence, moins de 8 Mo.
- Nommage : `01-radio-sphere-{phone|tablet-7in|tablet-10in|android-tv}-{slug}-{L}x{H}.png`.
- Contrôles : dimensions et nombre de fichiers par archive, recherche des mots interdits dans les données injectées, planche contact par format relue à l'œil.
- `AGENTS.md` : une ligne sur l'emplacement du générateur ; `roadmap.md` mis à jour.
