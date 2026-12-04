package app.maevidoo.nutrition.service;

import app.maevidoo.common.api.PageResult;
import app.maevidoo.common.business.PageQuery;
import app.maevidoo.nutrition.api.ChoiceInput;
import app.maevidoo.nutrition.api.ChoiceResult;
import app.maevidoo.nutrition.api.Composition;
import app.maevidoo.nutrition.api.CompositionInput;
import app.maevidoo.nutrition.api.Food;
import app.maevidoo.nutrition.business.FoodSearch;
import app.maevidoo.nutrition.business.NutritionService;
import app.maevidoo.nutrition.business.NutritionValidator;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** REST API of the nutrition zone ({@code /api/nutrition}); contract: {@code docs/api-nutrition.md}. */
@RestController
@RequestMapping(NutritionController.PATH)
class NutritionController {

    static final String PATH = "/api/nutrition";
    static final String COMPOSITION = "/composition";
    static final String FOODS = "/foods";
    static final String CHOICES = "/choices";

    private final NutritionService service;
    private final FoodSearch search;

    NutritionController(NutritionService service, FoodSearch search) {
        this.service = service;
        this.search = search;
    }

    @PostMapping(COMPOSITION)
    Composition composition(@RequestBody CompositionInput input) {
        return service.composition(input);
    }

    /** One page of the foods matching {@code ?q=} (required); {@code ?page=&size=} as for every list. */
    @GetMapping(FOODS)
    PageResult<Food> foods(@RequestParam(name = NutritionValidator.QUERY, required = false) String query,
                           @RequestParam(name = PageQuery.PAGE, required = false) Integer page,
                           @RequestParam(name = PageQuery.SIZE, required = false) Integer size) {
        return search.search(query, page, size);
    }

    @PutMapping(CHOICES)
    ChoiceResult choose(@RequestBody ChoiceInput input) {
        return service.choose(input);
    }

    /** Forgets the cook's choice of {@code ?ingredient=}: 204, also when there was none. */
    @DeleteMapping(CHOICES)
    ResponseEntity<Void> forget(@RequestParam(name = NutritionValidator.INGREDIENT, required = false) String ingredient) {
        service.forget(ingredient);
        return ResponseEntity.noContent().build();
    }
}
