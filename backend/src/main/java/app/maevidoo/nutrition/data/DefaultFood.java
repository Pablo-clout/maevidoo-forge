package app.maevidoo.nutrition.data;

/**
 * One line of {@code default-foods.csv}: an ingredient name as a cook writes it and the Ciqual code counted for it,
 * or {@value #NONE} when that name must match no food on its own (a word too vague, such as {@code pâte}).
 */
public record DefaultFood(String ingredient, String code) {

    /** The code of a name that matches no food on purpose. */
    public static final String NONE = "-";

    public boolean isNone() {
        return NONE.equals(code);
    }
}
