package app.maevidoo.recipes.service;

import app.maevidoo.common.api.Upload;
import app.maevidoo.recipes.api.RecipeReading;
import app.maevidoo.recipes.business.RecipeReadingService;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/**
 * Reading a recipe from a photo ({@code POST /api/recipes/readings}): answers the draft read, stores nothing.
 * Contract: {@code docs/api-recipes.md} § Reading a recipe from a photo.
 */
@RestController
@RequestMapping(RecipeController.PATH + RecipeReadingController.READINGS)
class RecipeReadingController {

    static final String READINGS = "/readings";

    private final RecipeReadingService service;

    RecipeReadingController(RecipeReadingService service) {
        this.service = service;
    }

    /** Reads the image of the part {@code file} (an absent part reaches the service as null: {@code required}). */
    @PostMapping
    RecipeReading read(@RequestParam(name = Upload.FILE_PART, required = false) MultipartFile file) {
        return service.read(RecipePhotoController.bytes(file));
    }
}
