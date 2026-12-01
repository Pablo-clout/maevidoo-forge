package app.maevidoo.recipes;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.math.BigDecimal;

/** Row of {@code recipe_ingredient}. */
@Embeddable
record IngredientEntity(
        @Column(name = "quantity", precision = 10, scale = 3) BigDecimal quantity,
        @Column(name = "unit", length = 20) String unit,
        @Column(name = "name", length = 120, nullable = false) String name) {
}
