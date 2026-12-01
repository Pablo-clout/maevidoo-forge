package app.maevidoo.recipes;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/** Row of {@code recipe_step}. */
@Embeddable
record StepEntity(@Column(name = "text", length = 2000, nullable = false) String text) {
}
