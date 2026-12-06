package app.maevidoo.recipes.service;

import app.maevidoo.common.api.FieldCode;
import app.maevidoo.common.api.Upload;
import app.maevidoo.common.business.FieldError;
import app.maevidoo.common.business.InvalidInputException;
import app.maevidoo.recipes.api.ReaderChoice;
import app.maevidoo.recipes.api.RecipeReading;
import app.maevidoo.recipes.business.RecipeReadingService;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.request.async.DeferredResult;
import org.springframework.web.multipart.MultipartFile;

/**
 * Reading a recipe from a photo ({@code POST /api/recipes/readings?reader=ollama|claude}): answers the draft
 * read, stores nothing. The reading runs off the request thread and stops when the client goes away
 * ({@link ReadingRunner}).
 * Contract: {@code docs/api-recipes.md} § Reading a recipe from a photo.
 */
@RestController
@RequestMapping(RecipeController.PATH + RecipeReadingController.READINGS)
class RecipeReadingController {

    static final String READINGS = "/readings";

    private final RecipeReadingService service;
    private final ReadingRunner runner;

    RecipeReadingController(RecipeReadingService service, ReadingRunner runner) {
        this.service = service;
        this.runner = runner;
    }

    /**
     * Reads the image of the part {@code file} (an absent part reaches the service as null: {@code required}) with
     * the reader of {@code ?reader=} ({@code ollama} when absent); an unknown reader is refused before the file is
     * looked at. Closing the connection (« Annuler », leaving the screen) stops the reading.
     */
    @PostMapping
    DeferredResult<RecipeReading> read(@RequestParam(name = Upload.FILE_PART, required = false) MultipartFile file,
                                       @RequestParam(name = ReaderChoice.PARAMETER, required = false) String reader,
                                       HttpServletRequest request) {
        ReaderChoice choice = reader == null ? ReaderChoice.DEFAULT : ReaderChoice.fromCode(reader).orElseThrow(
                () -> new InvalidInputException(List.of(
                        FieldError.of(ReaderChoice.PARAMETER, FieldCode.FORMAT, "error.recipe.reading.reader.format"))));
        byte[] bytes = RecipePhotoController.bytes(file);
        return runner.run(() -> service.read(bytes, choice), request);
    }
}
