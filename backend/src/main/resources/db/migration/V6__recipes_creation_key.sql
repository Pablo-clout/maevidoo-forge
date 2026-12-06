-- Recipes zone: the Idempotency-Key a recipe was created with (POST /api/recipes), so that a creation sent
-- again with the same key (its answer was lost, « Réessayer ») gives back that recipe instead of a second one.
-- Null for the recipes created without a key (before this migration, or by a client that sends none).
-- Kept as long as the recipe (no cleanup for now). SQL portable (H2, PostgreSQL).
ALTER TABLE recipe ADD COLUMN creation_key UUID;
ALTER TABLE recipe ADD CONSTRAINT recipe_creation_key UNIQUE (creation_key);
