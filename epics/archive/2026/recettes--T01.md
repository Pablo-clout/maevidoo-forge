2026-12-01 · recettes/T01 · L'API REST des recettes (Spring Boot, H2 + Flyway) crée, lit, modifie et supprime une recette, avec verrou optimiste et erreurs codées
  - Erreurs RFC 9457 avec un code global et un code par champ, traduits par le client — Pablo veut aucun texte en dur ; contrat : docs/api-recettes.md
  - Validateur écrit à la main plutôt que Bean Validation — il donne les codes, le retrait des blancs et les index du contrat
  - API sur 127.0.0.1 seulement tant qu'il n'y a pas de comptes — undo : retirer server.address
