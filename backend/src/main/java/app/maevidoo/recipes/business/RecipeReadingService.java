package app.maevidoo.recipes.business;

import app.maevidoo.common.api.FieldCode;
import app.maevidoo.common.api.Upload;
import app.maevidoo.common.business.FieldError;
import app.maevidoo.common.business.InvalidInputException;
import app.maevidoo.recipes.api.PhotoFormat;
import app.maevidoo.recipes.api.ReaderChoice;
import app.maevidoo.recipes.api.RecipeReading;
import java.util.List;
import org.springframework.stereotype.Service;

/**
 * Use case "read a recipe on a photo": checks the image as a photo of a recipe is checked, has it read by the
 * {@link RecipeReader} asked for ({@link RecipeReaders}), brings the result within the limits
 * ({@link RecipeReadingCleaner}). Nothing is stored.
 */
@Service
public class RecipeReadingService {

    private final RecipeReaders readers;

    RecipeReadingService(RecipeReaders readers) {
        this.readers = readers;
    }

    /**
     * The draft read on {@code file} (the bytes of the part sent, null when there was none) by {@code reader}.
     *
     * @throws InvalidInputException  {@code required}, {@code too_long} or {@code format} on {@code file}
     * @throws RecipeReadingException {@code no_recipe_found} when neither a title, an ingredient nor a step was
     *                                read; {@code reading_failed} or {@code reading_unavailable} from the reader
     */
    public RecipeReading read(byte[] file, ReaderChoice reader) {
        PhotoFormat format = checkedFormat(file);
        RecipeReading reading = RecipeReadingCleaner.clean(readers.of(reader).read(file, format));
        if (reading.title() == null && reading.ingredients().isEmpty() && reading.steps().isEmpty()) {
            throw new RecipeReadingException(RecipeErrorCode.NO_RECIPE_FOUND);
        }
        return reading;
    }

    /** Same rules and texts as a photo added to a recipe ({@link PhotoService#add}). */
    private static PhotoFormat checkedFormat(byte[] file) {
        if (file == null || file.length == 0) {
            throw invalidFile(FieldError.of(Upload.FILE_PART, FieldCode.REQUIRED, "error.recipe.photo.file.required"));
        }
        if (file.length > PhotoService.MAX_BYTES) {
            throw invalidFile(FieldError.of(Upload.FILE_PART, FieldCode.TOO_LONG, "error.upload.file.too_long",
                    PhotoService.MAX_MEGABYTES));
        }
        PhotoFormat format = PhotoImage.detect(file).orElse(null);
        if (format == null || !PhotoImage.decodes(file, format)) {
            throw invalidFile(FieldError.of(Upload.FILE_PART, FieldCode.FORMAT, "error.recipe.photo.file.format"));
        }
        return format;
    }

    private static InvalidInputException invalidFile(FieldError error) {
        return new InvalidInputException(List.of(error));
    }
}
