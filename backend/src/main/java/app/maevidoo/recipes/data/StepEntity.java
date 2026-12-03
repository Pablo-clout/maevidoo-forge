package app.maevidoo.recipes.data;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/** Row of {@code recipe_step}. */
@Embeddable
public record StepEntity(@Column(name = "text", length = 2000, nullable = false) String text) {
}
