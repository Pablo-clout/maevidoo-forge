package app.maevidoo.recipes.data;

import app.maevidoo.recipes.api.RecipeCategory;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;

/** The filters of the recipe list, built for {@link RecipeRepository#findAll(Specification, org.springframework.data.domain.Pageable)}. */
public final class RecipeSpecifications {

    /** Order of the list: by title ignoring case and accents ({@link TitleSortKey}), then by id so that it is stable. */
    public static final Sort LIST_ORDER = Sort.by(RecipeEntity.TITLE_SORT_KEY, RecipeEntity.ID);

    private static final char ESCAPE = '\\';
    private static final String ANY = "%";

    private RecipeSpecifications() {
    }

    /**
     * Recipes whose {@link SearchText} holds every one of {@code words} (already folded by {@link TextFold})
     * and, for each of {@code category} and {@code tag} that is not null, of that category and carrying that tag.
     * Nothing asked: every recipe.
     */
    public static Specification<RecipeEntity> matching(List<String> words, RecipeCategory category, String tag) {
        return (root, query, builder) -> {
            List<Predicate> all = new ArrayList<>();
            if (category != null) {
                all.add(builder.equal(root.get(RecipeEntity.CATEGORY), category));
            }
            for (String word : words) {
                all.add(builder.like(root.get(RecipeEntity.SEARCH_TEXT), ANY + escape(word) + ANY, ESCAPE));
            }
            if (tag != null) {
                Subquery<Long> carrying = query.subquery(Long.class);
                Root<RecipeEntity> recipe = carrying.from(RecipeEntity.class);
                Join<RecipeEntity, String> tags = recipe.join(RecipeEntity.TAGS);
                carrying.select(recipe.get(RecipeEntity.ID)).where(builder.equal(recipe, root), builder.equal(tags, tag));
                all.add(builder.exists(carrying));
            }
            return builder.and(all.toArray(Predicate[]::new));
        };
    }

    /** A word is looked for as typed: {@code %} and {@code _} lose their LIKE meaning. */
    static String escape(String word) {
        return word.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
