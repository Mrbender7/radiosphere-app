## Diagnostic réel (merci l'agent AS)

L'agent Android Studio a mis le doigt sur la **vraie cause racine**, qui est plus propre que ma théorie initiale du double `<?xml` :

Image Asset Studio crée **deux fichiers qui partagent le même nom physique** :
- `app/src/main/res/values/ic_launcher_background.xml` → contient `<color name="ic_launcher_background">#...</color>`
- `app/src/main/res/drawable/ic_launcher_background.xml` → contient le `<vector>` adaptatif

En mode Release, AAPT2 "aplatit" parfois les noms lors du merge des ressources → collision → `ParseError` sur le drawable (qui n'a en fait rien de cassé). C'est exactement pour ça que la 1.3.4 passait : à l'époque AS générait directement dans `colors.xml`, pas dans un fichier séparé.

La convention Android moderne est claire : **toutes les `<color>` vont dans `res/values/colors.xml`**, jamais dans un fichier portant le même nom qu'un drawable.

## Solution proposée

Adapter `repair-launcher-icons.ps1` pour qu'il fasse **les deux corrections** d'un coup :

### Étape 1 (nouvelle, prioritaire) — fusion du fichier de couleur

Pour le projet ciblé :
1. Vérifier l'existence de `android/app/src/main/res/values/ic_launcher_background.xml`.
2. Si présent :
   - Lire le `<color name="ic_launcher_background">#XXXXXX</color>` qu'il contient.
   - Ouvrir (ou créer) `android/app/src/main/res/values/colors.xml`.
   - Si `colors.xml` contient déjà une entrée `name="ic_launcher_background"` → la remplacer par la nouvelle valeur (au cas où l'utilisateur a changé la couleur de fond).
   - Sinon → ajouter la ligne `<color name="ic_launcher_background">#XXXXXX</color>` à l'intérieur du bloc `<resources>...</resources>`.
   - **Supprimer** le fichier `values/ic_launcher_background.xml`.
3. Logger en couleur : `[MERGE]` (fusionné), `[OK]` (déjà fusionné), `[SKIP]` (rien à faire).

Le drawable `drawable/ic_launcher_background.xml` n'est **pas touché**, conformément à la consigne de l'agent AS.

### Étape 2 (existante, en filet de sécurité) — nettoyage `<?xml` parasite

On garde la passe actuelle qui scanne les 3 fichiers XML (`ic_launcher.xml`, `ic_launcher_round.xml`, `ic_launcher_background.xml`) et retire les déclarations `<?xml ?>` en doublon. C'est gratuit, ça ne casse rien, et ça couvre l'autre bug d'AS si jamais il refait surface sur une future version.

### Bilan affiché

```
>>> Bilan :
    Etape 1 (collision values/drawable) : X fusionne(s), Y deja propre(s)
    Etape 2 (declarations XML doublons) : X repare(s), Y deja propre(s)
```

## Workflow utilisateur (inchangé, toujours 1 commande après AS)

```text
1. .\radiosphere_v1_4_0.ps1
2. Android Studio : Image Asset Studio (changer l'icone)
3. .\repair-launcher-icons.ps1            <-- fait MAINTENANT les 2 fixes
4. Build > Generate Signed Bundle         <-- passe sans erreur
```

## Sur ta remarque "c'est très lourd pour mettre une icône"

Tu as raison, et **non, la procédure ne va pas devenir plus lourde** : c'est toujours le même unique script à lancer. La différence c'est qu'il devient enfin **fiable** parce qu'il s'attaque à la vraie cause (collision de noms) et plus seulement au symptôme (XML doublon).

À terme on pourrait même intégrer cet appel directement à la fin de `radiosphere_v1_4_0.ps1`, mais comme le script principal s'exécute **avant** Image Asset Studio, ça n'aurait pas de sens. Le script de réparation doit rester séparé et lancé **après** AS.

## Fichiers modifiés

- `repair-launcher-icons.ps1` → ajout de l'étape 1 (fusion vers `colors.xml`), conservation de l'étape 2.
- Aucun autre fichier touché (ni le PS1 principal, ni le code React/Capacitor, ni la config native).
