package app.maevidoo.recipes;

import java.net.URI;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** REST API of the recipes ({@code /api/recipes}); contract: {@code docs/api-recipes.md}. */
@RestController
@RequestMapping(RecipeController.Path)
class RecipeController {

    static final String Path = "/api/recipes";
        private static final int DIGITS_MAX_ID = 18; // always fits in a long

    private final RecipeService service;

    RecipeController(RecipeService service) {
        this.service = service;
    }

    @GetMapping
    List<RecipeSummary> lister() {
        return service.lister();
    }

    @GetMapping("/{id}")
    Recipe read(@PathVariable("id") String id) {
        return service.read(identifiant(id));
    }

    @PostMapping
    ResponseEntity<Recipe> create(@RequestBody RecipeInput input) {
        Recipe recipe = service.create(input);
        return ResponseEntity.created(URI.create(Path + "/" + recipe.id())).body(recipe);
    }

    @PutMapping("/{id}")
    Recipe edit(@PathVariable("id") String id, @RequestBody RecipeEdit edit) {
        return service.edit(identifiant(id), edit);
    }

    @DeleteMapping("/{id}")
    ResponseEntity<Void> delete(@PathVariable("id") String id) {
        service.delete(identifiant(id));
        return ResponseEntity.noContent().build();
    }

    /** A non-numeric id (or one too large) designates no recipe: 404, like an unknown id. */
    private static long identifiant(String brut) {
        if (brut.isEmpty() || brut.length() > DIGITS_MAX_ID || !brut.chars().allMatch(c -> c >= '0' && c <= '9')) {
            throw new RecipeNotFoundException();
        }
        return Long.parseLong(brut);
    }
}
