-- Nutrition zone: the food the cook chose for an ingredient name, for every recipe.
-- Key: the name trimmed, inner spaces reduced to one, folded by TextFold (120 characters at most,
-- up to 240 once folded: "œ" becomes "oe"). Global: no accounts yet (the sign-in task adds the user to the key).
-- SQL portable (H2, PostgreSQL).
CREATE TABLE nutrition_ingredient_choice (
    ingredient_key VARCHAR(240) NOT NULL PRIMARY KEY,
    food_code      VARCHAR(10)  NOT NULL
);
