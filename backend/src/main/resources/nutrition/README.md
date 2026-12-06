# Données de la zone nutrition

Lues une fois au démarrage de l'API (`app.maevidoo.nutrition.data`). Contrat : `docs/api-nutrition.md`.

## Source et licence de `ciqual-2025.csv`

Anses. 2025. Table de composition nutritionnelle des aliments Ciqual. https://ciqual.anses.fr/ — doi:10.57745/RDMHWY.
Licence Ouverte / Etalab 2.0 : réutilisation libre en citant la source ; l'écran affiche « Anses. 2025. Table de composition nutritionnelle des aliments Ciqual » sous les valeurs.

Fichier **généré**, ne pas l'éditer à la main : `node tools/ciqual-import.mjs` le réécrit depuis `tools/data/ciqual-2025.xlsx` (MD5 `0d9758ce23f3f13dd63a005bc1bb4f2c`), octet pour octet. Une ligne par aliment, dans l'ordre du classeur :

| Colonne | Colonne Ciqual |
|---------|----------------|
| `code` | `alim_code` |
| `name` | `alim_nom_fr` (retours à la ligne remplacés par une espace) |
| `energyKcal` | Energie, Règlement UE N° 1169/2011 (kcal/100 g) |
| `protein` | Protéines, N x facteur de Jones (g/100 g) |
| `carbohydrates` | Glucides (g/100 g) |
| `sugars` | Sucres (g/100 g) |
| `fat` | Lipides (g/100 g) |
| `saturatedFat` | AG saturés (g/100 g) |
| `fibre` | Fibres alimentaires (g/100 g) |
| `salt` | Sel chlorure de sodium (g/100 g) |

Valeurs pour 100 g, point décimal ; les marqueurs Ciqual sont gardés : `-` (pas de valeur : compté 0, nutriment `complete: false`), `traces` et `< x` (comptés 0).

## Fichiers écrits à la main

- `default-foods.csv` — l'aliment retenu par défaut pour un nom d'ingrédient courant (choix de l'auteur, corrigeable à l'écran).
- `units.csv` — le poids d'une unité (`exact` pour les masses, `estimated` pour les volumes à 1 g/ml et les mesures de cuisine).
- `pieces.csv` — le poids typique d'une pièce d'un aliment (ligne sans unité), par code Ciqual.
- `unit-foods.csv` — l'aliment compté pour un nom écrit avec une unité, avant la liste par défaut (« 1 cube » de « bouillon » : le bouillon déshydraté).
- `note-words.csv` — les mots qui font d'une partie de parenthèse une note et non une variante : la parenthèse est coupée aux virgules, une partie qui commence par l'un d'eux (ou qui est une quantité suivie d'une unité de `units.csv`) est une note (« beurre (pour le moule) », « sel (facultatif) ») ; les autres parties restent (« sucre (glace, pour décorer) » garde « glace »). La note ne compte pas dans la clé de choix ni dans le rapprochement.

Les lignes commençant par `#` sont des commentaires. Un test vérifie que chaque code existe et que le nom recopié est celui de la table.
