package app.maevidoo.recipes.data;

import app.maevidoo.common.data.TextFold;
import app.maevidoo.recipes.api.RecipeInput;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/**
 * Row of {@code recipe_tag}: the tag as stored, and its {@link TextFold} key that the suggestions
 * search on ({@code "été"} is found by typing {@code "ete"}).
 */
@Embeddable
public record TagEntity(
        @Column(name = "name", length = RecipeEntity.TAG_LENGTH, nullable = false) String name,
        @Column(name = "fold_key", length = RecipeInput.TAG_FOLDED_MAX, nullable = false) String foldKey) {

    static TagEntity of(String name) {
        return new TagEntity(name, TextFold.fold(name));
    }
}
