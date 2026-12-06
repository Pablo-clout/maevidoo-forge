package app.maevidoo.recipes.business;

import static app.maevidoo.recipes.business.PhotoImageTest.image;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import app.maevidoo.common.business.InvalidInputException;
import app.maevidoo.recipes.api.Ingredient;
import app.maevidoo.recipes.api.PhotoFormat;
import app.maevidoo.recipes.api.RecipeReading;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;

/** The use case with a fake reader: checks of the file (AC-3), no recipe found (AC-4), cleaning applied (AC-2). */
class RecipeReadingServiceTest {

    private final AtomicReference<PhotoFormat> formatSent = new AtomicReference<>();

    private RecipeReadingService serviceReading(RawRecipeReading answer) {
        return new RecipeReadingService((image, format) -> {
            formatSent.set(format);
            return answer;
        });
    }

    private static RawRecipeReading tarte() {
        return new RawRecipeReading(" Tarte ", null, null, List.of(), List.of(), List.of());
    }

    private String fileError(byte[] file) {
        try {
            serviceReading(tarte()).read(file);
            return "none";
        } catch (InvalidInputException e) {
            return e.errors().stream().map(f -> f.field() + ":" + f.code().value()).toList().toString();
        }
    }

    @Test
    void readsAJpegOrAPngAndCleansTheDraft() {
        RecipeReading reading = serviceReading(tarte()).read(image("jpg", 40, 30));
        assertThat(reading.title()).isEqualTo("Tarte");
        assertThat(formatSent.get()).isEqualTo(PhotoFormat.JPEG);
        serviceReading(tarte()).read(image("png", 40, 30));
        assertThat(formatSent.get()).isEqualTo(PhotoFormat.PNG);
    }

    @Test
    void anAbsentOrEmptyFileIsRequired() {
        assertThat(fileError(null)).isEqualTo("[file:required]");
        assertThat(fileError(new byte[0])).isEqualTo("[file:required]");
    }

    @Test
    void aFileOverFiveMegabytesIsTooLong() {
        assertThat(fileError(new byte[PhotoService.MAX_BYTES + 1])).isEqualTo("[file:too_long]");
    }

    @Test
    void aFileThatIsNotAReadableJpegOrPngIsFormat() {
        assertThat(fileError("GIF89a not an image".getBytes())).isEqualTo("[file:format]");
        byte[] truncated = Arrays.copyOf(image("jpg", 200, 200), 40);
        assertThat(fileError(truncated)).isEqualTo("[file:format]");
    }

    @Test
    void theReaderIsNotCalledForAFileRefused() {
        fileError(new byte[0]);
        assertThat(formatSent.get()).isNull();
    }

    @Test
    void aPhotoWithNeitherTitleNorIngredientNorStepIsNoRecipeFound() {
        RawRecipeReading onlyBlanks = new RawRecipeReading("  ", null, "dessert",
                List.of(new Ingredient(null, "g", " ")), List.of(" "), List.of("rapide"));
        assertThatThrownBy(() -> serviceReading(onlyBlanks).read(image("jpg", 40, 30)))
                .isInstanceOfSatisfying(RecipeReadingException.class,
                        e -> assertThat(e.errorCode()).isEqualTo(RecipeErrorCode.NO_RECIPE_FOUND));
    }

    @Test
    void oneStepAloneIsARecipeFound() {
        RawRecipeReading oneStep = new RawRecipeReading(null, null, null, null, List.of("Cuire"), null);
        assertThat(serviceReading(oneStep).read(image("jpg", 40, 30)).steps()).hasSize(1);
    }
}
