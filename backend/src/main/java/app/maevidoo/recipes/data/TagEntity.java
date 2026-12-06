package app.maevidoo.recipes.data;

import app.maevidoo.common.data.TextFold;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/**
 * Row of {@code recipe_tag}: the tag as stored, and its {@link TextFold} key that the suggestions
 * search on ({@code "été"} is found by typing {@code "ete"}).
 */
@Embeddable
public record TagEntity(
        @Column(name = "name", length = RecipeEntity.TAG_LENGTH, nullable = false) String name,
        @Column(name = "fold_key", length = TagEntity.FOLD_KEY_LENGTH, nullable = false) String foldKey) {

    /** Length of the {@code recipe_tag.fold_key} column (migration 3): a longer folded tag is refused at input. */
    public static final int FOLD_KEY_LENGTH = 60;

    static TagEntity of(String name) {
        return new TagEntity(name, TextFold.fold(name));
    }
}
