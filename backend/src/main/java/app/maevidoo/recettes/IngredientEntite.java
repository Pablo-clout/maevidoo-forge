package app.maevidoo.recettes;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.math.BigDecimal;

/** Ligne de {@code recette_ingredient}. */
@Embeddable
record IngredientEntite(
        @Column(name = "quantite", precision = 10, scale = 3) BigDecimal quantite,
        @Column(name = "unite", length = 20) String unite,
        @Column(name = "nom", length = 120, nullable = false) String nom) {
}
