package app.maevidoo.recipes.service;

import app.maevidoo.common.api.FieldCode;
import app.maevidoo.common.api.Upload;
import app.maevidoo.common.business.FieldError;
import app.maevidoo.common.business.InvalidInputException;
import app.maevidoo.recipes.api.PhotoContent;
import app.maevidoo.recipes.api.PhotoList;
import app.maevidoo.recipes.api.PhotoSize;
import app.maevidoo.recipes.business.PhotoService;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/**
 * REST API of the photos of a recipe ({@code /api/recipes/{id}/photos}); contract: {@code docs/api-recipes.md}
 * § Photos of a recipe.
 */
@RestController
@RequestMapping(RecipeController.PATH + "/{id}/photos")
class RecipePhotoController {

    /** A photo's bytes never change (its id is never reused): the browser keeps them for a year. */
    static final String CACHE_CONTROL = "private, max-age=31536000, immutable";
    /** A photo id that is not one: designates no photo, so the service answers 404 as for an unknown id. */
    private static final long NO_PHOTO = -1;
    /** The browser takes the bytes for the declared image type only, never sniffs them as something else. */
    private static final String CONTENT_TYPE_OPTIONS = "X-Content-Type-Options";
    private static final String NO_SNIFF = "nosniff";

    private final PhotoService service;

    RecipePhotoController(PhotoService service) {
        this.service = service;
    }

    /** Adds the image of the part {@code file} (an absent part reaches the service as null: {@code required}). */
    @PostMapping
    ResponseEntity<PhotoList> add(@PathVariable("id") String id,
                                  @RequestParam(name = Upload.FILE_PART, required = false) MultipartFile file) {
        long recipeId = RecipeController.parseId(id);
        return ResponseEntity.status(HttpStatus.CREATED).body(service.add(recipeId, bytes(file)));
    }

    /** The bytes of a photo, {@code ?size=full} (default) or {@code thumbnail}. */
    @GetMapping("/{photoId}")
    ResponseEntity<byte[]> read(@PathVariable("id") String id, @PathVariable("photoId") String photoId,
                                @RequestParam(name = PhotoSize.PARAMETER, required = false) String size) {
        PhotoSize photoSize = size == null ? PhotoSize.FULL : PhotoSize.fromCode(size).orElseThrow(
                () -> new InvalidInputException(List.of(
                        FieldError.of(PhotoSize.PARAMETER, FieldCode.FORMAT, "error.recipe.photo.size.format"))));
        PhotoContent content = service.read(RecipeController.parseId(id), parsePhotoId(photoId), photoSize);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(content.format().mediaType()))
                .header(HttpHeaders.CACHE_CONTROL, CACHE_CONTROL)
                .header(CONTENT_TYPE_OPTIONS, NO_SNIFF)
                .body(content.bytes());
    }

    @PutMapping("/{photoId}/cover")
    PhotoList makeCover(@PathVariable("id") String id, @PathVariable("photoId") String photoId) {
        return service.makeCover(RecipeController.parseId(id), parsePhotoId(photoId));
    }

    @DeleteMapping("/{photoId}")
    PhotoList delete(@PathVariable("id") String id, @PathVariable("photoId") String photoId) {
        return service.delete(RecipeController.parseId(id), parsePhotoId(photoId));
    }

    /**
     * A non-numeric photo id designates no photo; the service still checks the recipe first, so an unknown
     * recipe answers {@code recipe_not_found} and a known one {@code photo_not_found}.
     */
    private static long parsePhotoId(String raw) {
        return RecipeController.isId(raw) ? Long.parseLong(raw) : NO_PHOTO;
    }

    /** The bytes of an uploaded part, null when there was none (also used by {@link RecipeReadingController}). */
    static byte[] bytes(MultipartFile file) {
        if (file == null) {
            return null;
        }
        try {
            return file.getBytes();
        } catch (IOException e) {
            throw new UncheckedIOException("Could not read the uploaded part", e);
        }
    }
}
