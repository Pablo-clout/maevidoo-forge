package app.maevidoo.recipes.business;

import app.maevidoo.common.business.StaleVersionException;
import app.maevidoo.recipes.api.Recipe;
import app.maevidoo.recipes.api.RecipeEdit;
import app.maevidoo.recipes.api.RecipeInput;
import app.maevidoo.recipes.api.RecipeSummary;
import app.maevidoo.recipes.data.RecipeEntity;
import app.maevidoo.recipes.data.RecipeRepository;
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
public class RecipeService {

    /** Order of the list: French collation, ignoring case and accents. */
    private static final Locale SORT_LOCALE = Locale.FRENCH;

    private final RecipeRepository recipes;
    private final Clock clock;

    RecipeService(RecipeRepository recipes, Clock clock) {
        this.recipes = recipes;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<RecipeSummary> list() {
        Collator collator = Collator.getInstance(SORT_LOCALE);
        collator.setStrength(Collator.PRIMARY);
        return recipes.findSummaries().stream()
                .sorted(Comparator.comparing(RecipeSummary::title, collator).thenComparing(RecipeSummary::id))
                .toList();
    }

    @Transactional(readOnly = true)
    public Recipe read(long id) {
        return RecipeMapper.toRecipe(find(id));
    }

    @Transactional
    public Recipe create(RecipeInput input) {
        RecipeInput cleaned = RecipeValidator.validate(input);
        RecipeEntity recipe = recipes.saveAndFlush(new RecipeEntity(cleaned, now()));
        return RecipeMapper.toRecipe(recipe);
    }

    /**
     * Replaces the content if {@code version} is the one in the database, otherwise {@code stale_version}.
     * Two edits at the same time with the same version: the second fails when writing (version column).
     */
    @Transactional
    public Recipe edit(long id, RecipeEdit edit) {
        RecipeEntity recipe = find(id);
        RecipeInput cleaned = RecipeValidator.validate(edit);
        if (recipe.version() != edit.version()) {
            throw new StaleVersionException();
        }
        recipe.replaceWith(cleaned, after(recipe.editedAt()));
        recipes.flush(); // so that the incremented version is visible
        return RecipeMapper.toRecipe(recipe);
    }

    @Transactional
    public void delete(long id) {
        if (recipes.removeById(id) == 0) {
            throw new RecipeNotFoundException();
        }
    }

    private RecipeEntity find(long id) {
        return recipes.findById(id).orElseThrow(RecipeNotFoundException::new);
    }

    /** Dates kept to the millisecond (HTTP contract). */
    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MILLIS);
    }

    /** An edit always advances {@code editedAt}, even within the same millisecond. */
    private Instant after(Instant previous) {
        Instant now = now();
        return now.isAfter(previous) ? now : previous.plusMillis(1);
    }
}
