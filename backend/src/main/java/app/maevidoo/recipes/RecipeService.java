package app.maevidoo.recipes;

import app.maevidoo.common.StaleVersionException;
import java.text.Collator;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Use cases of the recipes zone: list, read, create, edit, delete. */
@Service
class RecipeService {

        /** Order of the list: French collation, ignoring case and accents. */
    private static final Locale SORT_LOCALE = Locale.FRENCH;

    private final RecipeRepository recipes;
    private final Clock clock;

    RecipeService(RecipeRepository recipes, Clock clock) {
        this.recipes = recipes;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    List<RecipeSummary> lister() {
        Collator collator = Collator.getInstance(SORT_LOCALE);
        collator.setStrength(Collator.PRIMARY);
        return recipes.resumes().stream()
                .sorted(Comparator.comparing(RecipeSummary::title, collator).thenComparing(RecipeSummary::id))
                .toList();
    }

    @Transactional(readOnly = true)
    Recipe read(long id) {
        return find(id).versRecipe();
    }

    @Transactional
    Recipe create(RecipeInput input) {
        RecipeInput cleaned = RecipeValidator.validate(input);
        RecipeEntity recipe = recipes.saveAndFlush(new RecipeEntity(cleaned, maintenant()));
        return recipe.versRecipe();
    }

    /**
          * Replaces the content if {@code version} is the one in the database, otherwise 409. Two edits
          * at the same time with the same version: the second fails when writing (version column), also as 409.
     */
    @Transactional
    Recipe edit(long id, RecipeEdit edit) {
        RecipeEntity recipe = find(id);
        RecipeInput cleaned = RecipeValidator.validate(edit);
        if (recipe.version() != edit.version()) {
            throw new StaleVersionException();
        }
        recipe.replaceWith(cleaned, after(recipe.editedAt()));
                recipes.flush(); // so that the incremented version is visible
        return recipe.versRecipe();
    }

    @Transactional
    void delete(long id) {
        if (recipes.deleteParId(id) == 0) {
            throw new RecipeNotFoundException();
        }
    }

    private RecipeEntity find(long id) {
        return recipes.findById(id).orElseThrow(RecipeNotFoundException::new);
    }

        /** Dates kept to the millisecond (HTTP contract). */
    private Instant maintenant() {
        return clock.instant().truncatedTo(ChronoUnit.MILLIS);
    }

        /** An edit always advances {@code editedAt}, even within the same millisecond. */
    private Instant after(Instant previous) {
        Instant maintenant = maintenant();
        return maintenant.isAfter(previous) ? maintenant : previous.plusMillis(1);
    }
}
