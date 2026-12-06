2026-12-06 · screen-arrival/T01 · Mes recettes garde le focus pendant la recherche et les filtres ; un seul écran d'ouverture d'une recette pour cuisine et nutrition (lot B-1)
  - Une navigation qui ne change que la partie ?… de l'adresse n'est pas une arrivée : le focus reste, sauf si le contrôle qui l'avait disparaît (alors le titre) — sinon la recherche perdait les lettres tapées
  - Les états d'ouverture partagés vivent dans src/app/core/opening/ (pas libs/ui-wrapper, qui ignore Transloco et les routes) ; chaque écran garde son style de titre par variables CSS
  - Décidé pour Pablo : Retour du navigateur après avoir ajouté une étiquette laisse le focus en place (annuler : traiter popstate comme une arrivée)
