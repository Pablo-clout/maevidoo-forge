2026-12-01 · recettes/T02 · Écrans mobiles des recettes (liste, fiche, créer, modifier, supprimer) en Angular, sans texte en dur, et carte des zones tenue par ESLint et areas-check
  - Tous les textes passent par Transloco (public/i18n/fr.json) ; une règle ESLint refuse le texte littéral dans les gabarits — demandé par Pablo
  - Le montage des zones dans app.routes.ts est une règle codée et comptée (./<zone>/<zone>.routes), pas une exception du registre — undo : une entrée par zone
  - La barre d'action du bas n'est collante que si elle prend au plus 25 % de l'écran (PART_MAX_BARRE_COLLANTE), sinon elle va en fin de page — texte à 200 %
