package app.maevidoo.recipes.service;

import app.maevidoo.common.api.PageResult;
import app.maevidoo.common.business.PageQuery;
import app.maevidoo.recipes.api.Recipe;
import app.maevidoo.recipes.api.RecipeEdit;
import app.maevidoo.recipes.api.RecipeInput;
import app.maevidoo.recipes.api.RecipeSummary;
import app.maevidoo.recipes.api.TagSummary;
import app.maevidoo.recipes.business.RecipeFilter;
import app.maevidoo.recipes.business.RecipeNotFoundException;
import app.maevidoo.recipes.business.RecipeService;
import java.net.URI;
import java.util.List;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** REST API of the recipes ({@code /api/recipes}); contract: {@code docs/api-recipes.md}. */
@RestController
@RequestMapping(RecipeController.PATH)
class RecipeController {

    static final String PATH = "/api/recipes";
    private static final int ID_MAX_DIGITS = 18; // always fits in a long

    private final RecipeService service;

    RecipeController(RecipeService service) {
        this.service = service;
    }

    static final String TAGS = "/tags";

    /**
     * One page of the list: {@code ?page=0&size=20} by default (limits in {@link PageQuery}), filtered by
     * {@code ?q=} (words of the search), {@code ?category=} and {@code ?tag=} (repeated: every tag) when sent
     * ({@link RecipeFilter}).
     */
    @GetMapping
    PageResult<RecipeSummary> list(@RequestParam(name = PageQuery.PAGE, required = false) Integer page,
                                   @RequestParam(name = PageQuery.SIZE, required = false) Integer size,
                                   @RequestParam(name = RecipeFilter.QUERY, required = false) String query,
                                   @RequestParam(name = RecipeFilter.CATEGORY, required = false) String category,
                                   @RequestParam(name = RecipeFilter.TAG, required = false) List<String> tags) {
        PageQuery pageQuery = PageQuery.of(page, size);
        return service.list(pageQuery, RecipeFilter.of(query, category, tags));
    }

    /**
     * One page of the tags in use, the most used first ({@code ?page=&size=} as for the list), only those
     * holding {@code ?q=} when sent (the suggestions of a tag field).
     */
    @GetMapping(TAGS)
    PageResult<TagSummary> tags(@RequestParam(name = PageQuery.PAGE, required = false) Integer page,
                                @RequestParam(name = PageQuery.SIZE, required = false) Integer size,
                                @RequestParam(name = RecipeFilter.QUERY, required = false) String query) {
        return service.tags(PageQuery.of(page, size), query);
    }

    @GetMapping("/{id}")
    Recipe read(@PathVariable("id") String id) {
        return service.read(parseId(id));
    }

    /**
     * Creates a recipe; with {@code Idempotency-Key}, a key already seen answers the recipe it created (201 again,
     * nothing created).
     */
    @PostMapping
    ResponseEntity<Recipe> create(@RequestBody RecipeInput input,
                                  @RequestHeader(name = RecipeInput.IDEMPOTENCY_KEY, required = false) String key) {
        Recipe recipe;
        try {
            recipe = service.create(input, key);
        } catch (DataIntegrityViolationException e) {
            // the same key sent twice at once: the second one lost on the unique key, the first one is the answer
            recipe = service.created(key).orElseThrow(() -> e);
        }
        return ResponseEntity.created(URI.create(PATH + "/" + recipe.id())).body(recipe);
    }

    @PutMapping("/{id}")
    Recipe edit(@PathVariable("id") String id, @RequestBody RecipeEdit edit) {
        return service.edit(parseId(id), edit);
    }

    @DeleteMapping("/{id}")
    ResponseEntity<Void> delete(@PathVariable("id") String id) {
        service.delete(parseId(id));
        return ResponseEntity.noContent().build();
    }

    /** A non-numeric id (or one too large) designates no recipe: 404, like an unknown id. */
    static long parseId(String raw) {
        if (!isId(raw)) {
            throw new RecipeNotFoundException();
        }
        return Long.parseLong(raw);
    }

    /** Whether a path segment is an id: digits only, short enough to always fit in a {@code long}. */
    static boolean isId(String raw) {
        return !raw.isEmpty() && raw.length() <= ID_MAX_DIGITS && raw.chars().allMatch(c -> c >= '0' && c <= '9');
    }
}
