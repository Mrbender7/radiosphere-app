# Prompt : Appliquer le filtre de contenu RadioSphere.be

## Objectif
Implémenter sur le site web **radiosphere.be** la même couche de modération client-side que celle déjà présente dans l'application Capacitor (`src/services/contentFilter.ts`). Le filtre doit bloquer silencieusement les stations problématiques (extrémisme violent, terrorisme, incitation à la haine) sans jamais afficher de message explicite à l'utilisateur.

## Source de vérité
Utilise le fichier `src/services/contentFilter.ts` du repo comme référence exacte. Ne réduis pas la liste : tout ce qui y figure doit être reporté.

## Points d'application obligatoires
Applique le filtre à **quatre endroits minimum** :
1. **Couche API** — avant que les résultats de recherche/top/pays/genre n'atteignent l'UI.
2. **Garde de lecture** — refuser de lancer un stream si une station bloquée est passée par inadvertance.
3. **Stockage local** — nettoyer les favoris, l'historique et les caches de découvertes au démarrage (`pruneBlockedFavorites`).
4. **File média native / Android Auto** — re-filtrer avant tout envoi au pont natif.

## Liste de blocage à reporter

### Identifiants forts
- `stationIds` : UUID Radio Browser exacts (blocage sans ambiguïté).
- `streamUrls` : URL de flux exactes (minuscules).

### Noms (names)
- al nour, alnour, al-nour, radio al nour, النور
- al masirah, almasirah, al-masirah, al masira, almasira, المسيرة
- 21 september, 21september, twenty one september, ٢١ سبتمبر
- saba news, sabanews, سبأ نت, al eman radio, إذاعة الإيمان

### Noms restreints par pays (nameByCountry)
Bloquer uniquement pour le pays indiqué, afin d'éviter les faux positifs sur les homonymes :
- sam fm / samfm / سام → `YE`
- samaa fm / samaafm → `YE`

### Domaines (domains)
- alnour.com.lb, alnour.fm
- almasirah.net, almasirah.net.ye, saba.ye, sabanews.net, 21sep.net, 26sep.net


### Mots-clés (keywords) — inclure toutes les variantes
**Groupes et organisations :**
- Hezbollah / Hizbullah / Hizballah / Hezballah / hizbullahi / hizbullahin / hezbollahu
- Hamas / khamas / hammas / hamasradio / hamasu / hamasem
- ISIS / daesh / daech / islamicstate / dawlaislamia
- Al-Qaeda / alqaeda / alqaida / alkaida / qaida
- Taliban / talibanlar / talibowie / talibowi
- Al-Shabaab / alshabaab
- Boko Haram / bokoharam
- Jabhat al-Nusra / jabhatalnusra
- Tahrir al-Sham / tahriralsham
- Ansar al-Islam / ansaralislam
- Ansar al-Sharia / ansaralsharia
- Lashkar-e-Taiba / lashkaretaiba
- Jaish-e-Mohammed / jaishemohammed
- Mujahideen / mujahideen
- Takfiri / takfiri
- Houthi / Houthis / Huthi / Ansar Allah / Ansarallah / Ansarullah / Houthi Media
- Al-Masirah / Almasirah / Almasira
- AQAP / Kataib Hezbollah / Islamic Jihad (PIJ)

**Formes en écriture non latine (arabe, hébreu, cyrillique, grec, turc/polonais/suédois/allemand/romance, asiatique) :**
- arabe : حزب الله, حزبالله, حماس, كتائب القسام, الدولة الإسلامية, داعش, القاعدة, طالبان, الشباب المجاهدين, بوكو حرام, جبهة النصرة, هيئة تحرير الشام, أنصار الإسلام, أنصار الشريعة, المجاهدين, الجهاد الإسلامي, لشكر طيبة, جيش محمد
- hébreu : חיזבאללה, חמאס, דאעש
- cyrillique : хезболла, хизбалла, хизболла, хамас, игил, даиш, аль каида, алькаида, талибан, аш шабаб, боко харам, джебхат ан нусра, моджахед
- grec : χεζμπολάχ, χαμάς, ταλιμπάν
- turc/polonais/suédois/allemand/romance : hizbullahi, hizbullahin, talibanlar, talibowie, talibowi, hezbollahu, hamasu, hamasem, islamiska staten, panstwo islamskie, islami devlet, etat islamique, estado islamico, stato islamico, islamischer staat, islamitische staat, исламское государство, ісламська держава
- yéménite : الحوثي, الحوثيين, أنصار الله, انصار الله, المسيرة, хуситы, хуситов, ансар алла, フーシ, 胡塞, 후티
- asiatique : ヒズボラ, ハマス, タリバン, 真主党, 哈马斯, 塔利班, 伊斯兰国, 헤즈볼라, 하마스, 탈레반

### Regex
- `/\bal[\s-]?nour\b/i`
- `/\bhts\b/i`
- `/\bal[\s-]?masirah?\b/i`
- `/\bansar[\s-]?all?ah\b/i`
- `/\bhouthi(s)?\b/i`

## Normalisation du texte
Avant tout test, normaliser les chaînes avec la fonction `normalizeText` existante :
- minuscules
- suppression des diacritiques (NFD)
- suppression des harakat/tashkeel/tatweel arabes
- unification des variantes de alef / ya / ta-marbuta / kaf / ya persan
- suppression du niqqud hébreu
- conservation uniquement des lettres et chiffres

## Règles de correspondance
0. UUID de station exact → blocage immédiat.
1. URL du stream exacte (insensible à la casse) → blocage immédiat.
2. Sous-chaîne dans le domaine homepage ou streamUrl → blocage.
3. Sous-chaîne dans le nom normalisé → blocage.
3bis. Sous-chaîne `nameByCountry` dans le nom normalisé ET code pays correspondant (repli sur le libellé du pays si le code manque) → blocage.
4. Sous-chaîne dans le nom normalisé OU dans n'importe quel tag → blocage.
5. Test regex sur le nom brut → blocage.

## Comportement attendu
- **Silencieux** : jamais de toast/alerte indiquant qu'une station est bloquée.
- **Défensif** : si `station` est null/undefined, considérer comme non sûr (`return false`).
- **Performant** : pré-calculer les listes normalisées, court-circuiter au premier match.
- **Extensible** : garder la structure modulaire pour permettre un futur blocage par URL distante.

## Tests à ajouter
Reprendre et adapter les tests de `src/test/contentFilter.test.ts` :
- Al-Nour et ses variantes (latin, arabe, casse).
- Domaine alnour.com.lb / alnour.fm.
- Mots-clés dans les tags.
- Stations saines non bloquées (BBC, Radio Free Europe, J-Pop, etc.).
- Variantes en arabe, hébreu, cyrillique, grec, japonais, chinois, coréen, suédois, polonais, turc.
- Regex HTS sans faux positifs (ex. "Hot Hits Radio" doit rester sûr).
- Blocage par UUID exact, y compris avec un nom anodin et en casse mixte.
- Faux positifs connus **non bloqués** : SAM FM Hampshire (GB), Tamil_Murasam FM (IN).

## Audit périodique (dump Radio Browser)
- Scanner le dump complet `stations.json` avec `scripts/scan-radiobrowser.py` (correspondances par **mot entier**, sinon "Mura**sam fm**" génère des faux positifs).
- Le pays sensible est un **signal de revue**, jamais un critère de blocage : pas de bannissement d'un pays entier.
- Revue manuelle, puis ajout des UUID confirmés dans `stationIds` et des noms sans ambiguïté dans `keywords`.

## Livrables
- Fichier de service de filtrage côté client.
- Intégration dans les appels API, le player, et le nettoyage du stockage local.
- Fichier de tests unitaires couvrant les cas ci-dessus.
- Mise à jour du `about.md` si une section technique mentionne la modération.

## Rappels de sécurité
- Ne jamais stocker la raison du blocage dans un log visible côté client.
- Ne jamais permettre à l'utilisateur de contourner le filtre via un paramètre d'URL ou localStorage.
- Vérifier qu'aucune station du blocklist n'apparaît dans les listes de favoris exportées (CSV, etc.).
