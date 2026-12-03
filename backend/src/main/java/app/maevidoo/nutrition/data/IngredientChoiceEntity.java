package app.maevidoo.nutrition.data;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Row of {@code nutrition_ingredient_choice}: the food the cook chose for an ingredient name, keyed by
 * the name cleaned and folded (so that "Œufs" and "oeufs" share one choice). Global: no accounts yet.
 */
@Entity
@Table(name = "nutrition_ingredient_choice")
public class IngredientChoiceEntity {

    /**
     * Length of the key column: 2 × the longest name (120), as a fold may lengthen a name ({@code œ} → {@code oe}).
     * A longer key (Hangul under NFD: × 3) is refused as {@code too_long} by the nutrition validator, never cut.
     */
    public static final int KEY_LENGTH = 240;
    public static final int CODE_LENGTH = 10;

    @Id
    @Column(name = "ingredient_key", length = KEY_LENGTH, nullable = false)
    private String ingredientKey;

    @Column(name = "food_code", length = CODE_LENGTH, nullable = false)
    private String foodCode;

    protected IngredientChoiceEntity() {
        // for JPA
    }

    public IngredientChoiceEntity(String ingredientKey, String foodCode) {
        this.ingredientKey = ingredientKey;
        this.foodCode = foodCode;
    }

    public String ingredientKey() {
        return ingredientKey;
    }

    public String foodCode() {
        return foodCode;
    }
}
