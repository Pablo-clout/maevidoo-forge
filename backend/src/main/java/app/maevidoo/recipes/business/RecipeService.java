package app.maevidoo.recipes.business;

import app.maevidoo.common.api.PageResult;
import app.maevidoo.common.business.InputText;
import app.maevidoo.common.business.PageQuery;
import app.maevidoo.common.business.StaleVersionException;
import app.maevidoo.common.data.TextFold;
import app.maevidoo.recipes.api.Recipe;
import app.maevidoo.recipes.api.RecipeEdit;
import app.maevidoo.recipes.api.RecipeInput;
import app.maevidoo.recipes.api.RecipeSummary;
import app.maevidoo.recipes.api.TagSummary;
import app.maevidoo.recipes.data.RecipeCover;
import app.maevidoo.recipes.data.RecipeEntity;
import app.maevidoo.recipes.data.RecipePhotoRepository;
import app.maevidoo.recipes.data.RecipeRepository;
import app.maevidoo.recipes.data.RecipeSpecifications;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Use cases of the recipes zone: list (filtered), list the tags, read, create, edit, delete. */
@Service
public class RecipeService {

    private final RecipeRepository recipes;
    private final RecipePhotoRepository photos;
    private final Clock clock;

    RecipeService(RecipeRepository recipes, RecipePhotoRepository photos, Clock clock) {
        this.recipes = recipes;
        this.photos = photos;
        this.clock = clock;
    }

    /**
     * One page of the recipes that match {@code filter}, sorted by title ignoring case and accents.
     * The tags of the page come in one query ({@code @BatchSize}), the covers in one more; ingredients and steps
     * are not read.
     */
    @Transactional(readOnly = true)
    public PageResult<RecipeSummary> list(PageQuery query, RecipeFilter filter) {
        Page<RecipeEntity> page = recipes.findAll(
                RecipeSpecifications.matching(filter.words(), filter.category(), filter.tags()),
                PageRequest.of(query.page(), query.size(), RecipeSpecifications.LIST_ORDER));
        Map<Long, Long> covers = covers(page.getContent());
        return new PageResult<>(page.getContent().stream().map(r -> RecipeMapper.toSummary(r, covers.get(r.id())))
                .toList(), query.page(), query.size(), page.getTotalElements(), page.getTotalPages());
    }

    /** The cover photo of each recipe of the page that has one, by recipe id, in one query. */
    private Map<Long, Long> covers(List<RecipeEntity> page) {
        if (page.isEmpty()) {
            return Map.of();
        }
        return photos.findCovers(page.stream().map(RecipeEntity::id).toList()).stream()
                .collect(Collectors.toMap(RecipeCover::recipeId, RecipeCover::photoId));
    }

    /**
     * One page of the tags in use that hold {@code text} (case and accents ignored; blank or null: all of them),
     * the most used first, then by name, with the number of recipes that carry each.
     */
    @Transactional(readOnly = true)
    public PageResult<TagSummary> tags(PageQuery query, String text) {
        String folded = text == null ? "" : TextFold.fold(InputText.trim(text));
        Page<TagSummary> page = recipes.findTags(RecipeSpecifications.containing(folded),
                PageRequest.of(query.page(), query.size()));
        return new PageResult<>(page.getContent(), query.page(), query.size(), page.getTotalElements(),
                page.getTotalPages());
    }

    @Transactional(readOnly = true)
    public Recipe read(long id) {
        return RecipeMapper.toRecipe(find(id), photos.findIds(id));
    }

    @Transactional
    public Recipe create(RecipeInput input) {
        RecipeInput cleaned = RecipeValidator.validate(input);
        RecipeEntity recipe = recipes.saveAndFlush(new RecipeEntity(cleaned, now()));
        return RecipeMapper.toRecipe(recipe, List.of());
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
        return RecipeMapper.toRecipe(recipe, photos.findIds(id));
    }

    /** Deletes the recipe; its ingredients, steps, tags and photos go with it (foreign keys). */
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
