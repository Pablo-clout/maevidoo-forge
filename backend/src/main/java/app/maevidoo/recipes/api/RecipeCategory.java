package app.maevidoo.recipes.api;

import com.fasterxml.jackson.annotation.JsonValue;
import java.util.Arrays;
import java.util.Optional;

/** The fixed category of a recipe; {@link #code()} is the value written in the JSON. */
public enum RecipeCategory {
    STARTER("starter"),
    MAIN("main"),
    SIDE("side"),
    DESSERT("dessert"),
    BREAKFAST("breakfast"),
    DRINK("drink"),
    OTHER("other");

    private final String code;

    RecipeCategory(String code) {
        this.code = code;
    }

    @JsonValue
    public String code() {
        return code;
    }

    /** The category of a code of the contract; empty for an unknown code. */
    public static Optional<RecipeCategory> fromCode(String code) {
        return Arrays.stream(values()).filter(c -> c.code.equals(code)).findFirst();
    }
}
