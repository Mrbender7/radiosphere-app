# Renforcement du filtre de contenu (scan Radio Browser)

## Avis sur le résultat du script

Le scan a produit trois catégories :

**Faux positifs — ne rien faire**
- `SAM FM Hampshire` (UK, 2 UUID) et `Tamil_Murasam FM` (Inde) : le mot-clé "sam fm" matche par sous-chaîne ("Mura**sam FM**"). Le filtre de l'app ne bloque "sam fm" que si `countryCode = YE`, donc ces stations restent accessibles. C'est le comportement voulu.

**Vrais positifs — blocage par règle**
- `اذاعة الحادي والعشرين من سبتمبر` (Yémen) = "21 September", organe de propagande houthi. La règle latine "21 september" existe déjà mais ne matche pas l'écriture arabe en toutes lettres.
- `Suara Al Jihad FM Banjarmasin` (Indonésie) : "al jihad" n'est pas dans la blocklist actuelle.

**Zone grise — blocage par UUID**
- Radios coraniques / salafies / locales yéménites (Dar al-Hadith, Ibn al-Qayyim, Sana'a Radio, Sayun, Huna Aden, ". quran", Al-Muqrami). Le script les a taguées sur le seul critère "pays = Yémen", pas sur un signal extrémiste. Bloquer tout le pays serait de l'over-blocking : Google sanctionne un contenu, pas une nationalité. Le blocage par UUID exact est le bon compromis — zéro faux positif, et couvre exactement la liste qu'un re-scan Google verrait.

## Ce qui sera fait

### 1. `src/services/contentFilter.ts`

**a. Remplir `stationIds`** (actuellement vide) avec les 13 UUID yéménites du scan + `Suara Al Jihad FM` :
```
6b527198… (. quran)            c12d8e4d… (Huna Aden FM)
ad7f5a16… (Sana'a Radio)       33f27950… (Sayun Radio)
af0c6768… (Ibn al-Qayyim)      4d851641… (Quran Sanaa)
cff841cd… / 768d50f2… / d821eda6… (Dar al-Hadith ×3)
b2330072… (21 September)       62fbaf9d… (Al-Muqrami)
f159c2be… (Suara Al Jihad FM)
```
Les 3 UUID de faux positifs (SAM FM Hampshire ×2, Tamil_Murasam FM) sont explicitement **exclus**.

**b. Nouveaux mots-clés** pour couvrir les futures apparitions :
- `al jihad`, `aljihad`, `suara al jihad`, `الجهاد`
- forme arabe littérale du 21 septembre : `الحادي والعشرين من سبتمبر`, `الحادي والعشرون من سبتمبر`
- variantes déjà signalées par Gemini et absentes : `al manar`, `almanar`, `المنار`, `al aqsa tv` / `alaqsa tv` (uniquement la forme « TV/Radio » du média du Hamas, pour ne pas bloquer les stations religieuses génériques nommées d'après la mosquée).

**c. Commentaire de section** documentant que `stationIds` provient d'un scan Radio Browser daté, et qu'il doit être ré-audité si Radio Browser renumérote les UUID.

### 2. `src/test/contentFilter.test.ts`
- Chaque UUID bloqué est refusé même avec un nom anodin.
- `SAM FM Hampshire` (UK) et `Tamil_Murasam FM` (Inde) restent **autorisés** — garde-fou anti-régression sur les faux positifs.
- `Suara Al Jihad FM` bloqué par nom seul (sans UUID).
- Forme arabe de "21 September" bloquée.
- Non-régression sur les stations saines existantes.

### 3. `about.md` et `.lovable/prompts/radiosphere-content-filter-prompt.md`
Section modération mise à jour : ajout de la méthode « scan périodique du dump Radio Browser → blocage par UUID », et mention explicite des faux positifs connus à ne jamais bloquer.

### 4. Outillage (optionnel, à confirmer)
Verser le script de Gemini dans le repo sous `scripts/scan-radiobrowser.py`, corrigé pour :
- utiliser des correspondances par mot entier (évite "Mura**sam fm**") ;
- réutiliser la même liste de mots-clés que `contentFilter.ts` plutôt qu'une copie divergente.
Ainsi les prochains scans seront reproductibles.

## Hors périmètre
Aucun changement de version ni de script PS1. Je te demanderai avant tout bump (v1.5.4 / versionCode 28) une fois le correctif validé.
