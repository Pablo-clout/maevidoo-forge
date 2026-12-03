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
     * Length of the key: a name of at most 120 characters, folded ({@code œ} → {@code oe} may double a character).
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

    /** Points the choice at another food. */
    public void choose(String code) {
        this.foodCode = code;
    }
}
