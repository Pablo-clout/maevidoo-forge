package app.maevidoo.recettes;

import java.math.BigDecimal;

/** Un ingrédient d'une recette (contrat HTTP) : quantité et unité facultatives, nom obligatoire. */
public record Ingredient(BigDecimal quantite, String unite, String nom) {
}
