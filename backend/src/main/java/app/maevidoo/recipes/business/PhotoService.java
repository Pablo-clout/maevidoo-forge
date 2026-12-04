package app.maevidoo.recipes.business;

import app.maevidoo.common.api.FieldCode;
import app.maevidoo.common.api.Upload;
import app.maevidoo.common.business.FieldError;
import app.maevidoo.common.business.InvalidInputException;
import app.maevidoo.recipes.api.PhotoContent;
import app.maevidoo.recipes.api.PhotoFormat;
import app.maevidoo.recipes.api.PhotoList;
import app.maevidoo.recipes.api.PhotoSize;
import app.maevidoo.recipes.data.RecipePhotoEntity;
import app.maevidoo.recipes.data.RecipePhotoRepository;
import app.maevidoo.recipes.data.RecipeRepository;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Use cases of the photos of a recipe: add, read one size, make one the cover, delete. A change to the photos
 * changes neither the {@code version} nor the {@code editedAt} of the recipe: its row is only locked, so that
 * two changes to the same recipe's photos run one after the other.
 */
@Service
public class PhotoService {

    private static final int BYTES_PER_MEGABYTE = 1024 * 1024;
    /** Largest photo accepted, in megabytes (the {@code spring.servlet.multipart.max-file-size} too). */
    public static final int MAX_MEGABYTES = 5;
    /** Largest photo accepted, in bytes: 5 242 880 (HTTP contract). */
    public static final int MAX_BYTES = MAX_MEGABYTES * BYTES_PER_MEGABYTE;
    /** Most photos a recipe can have (HTTP contract). */
    public static final int MAX_PHOTOS = 10;
    /** Name of the list of photos, the {@code field} of {@code list_too_long}. */
    static final String PHOTOS = "photos";

    private final RecipeRepository recipes;
    private final RecipePhotoRepository photos;

    PhotoService(RecipeRepository recipes, RecipePhotoRepository photos) {
        this.recipes = recipes;
        this.photos = photos;
    }

    /**
     * Keeps {@code file} (the bytes of the part sent, null when there was none) as the last photo of the recipe
     * and makes its thumbnail. Refused with {@code invalid_input}: {@code required}, {@code too_long} or
     * {@code format} on {@code file}, {@code list_too_long} on {@code photos} when the recipe already has
     * {@value #MAX_PHOTOS}.
     */
    @Transactional
    public PhotoList add(long recipeId, byte[] file) {
        lockRecipe(recipeId);
        List<FieldError> errors = new ArrayList<>();
        boolean full = photos.countByRecipe(recipeId) >= MAX_PHOTOS;
        if (full) {
            errors.add(FieldError.of(PHOTOS, FieldCode.LIST_TOO_LONG, "error.recipe.photos.list_too_long", MAX_PHOTOS));
        }
        PhotoFormat format = null;
        byte[] thumbnail = null;
        if (file == null || file.length == 0) {
            errors.add(FieldError.of(Upload.FILE_PART, FieldCode.REQUIRED, "error.recipe.photo.file.required"));
        } else if (file.length > MAX_BYTES) {
            errors.add(FieldError.of(Upload.FILE_PART, FieldCode.TOO_LONG, "error.recipe.photo.file.too_long",
                    MAX_MEGABYTES));
        } else if (!full) { // decoding is the costly part: not for a photo that would be refused anyway
            format = PhotoImage.detect(file).orElse(null);
            thumbnail = format == null ? null : PhotoImage.thumbnail(file, format).orElse(null);
            if (thumbnail == null) {
                errors.add(FieldError.of(Upload.FILE_PART, FieldCode.FORMAT, "error.recipe.photo.file.format"));
            }
        }
        if (!errors.isEmpty()) {
            throw new InvalidInputException(errors);
        }
        Integer last = photos.findMaxPosition(recipeId);
        photos.save(new RecipePhotoEntity(recipeId, last == null ? 0 : last + 1, format, file, thumbnail));
        return list(recipeId);
    }

    /** The bytes of one size of a photo of this recipe, with their format. */
    @Transactional(readOnly = true)
    public PhotoContent read(long recipeId, long photoId, PhotoSize size) {
        Optional<PhotoContent> content = switch (size) {
            case FULL -> photos.findContent(recipeId, photoId);
            case THUMBNAIL -> photos.findThumbnail(recipeId, photoId).map(b -> new PhotoContent(PhotoFormat.JPEG, b));
        };
        return content.orElseThrow(() -> recipes.existsById(recipeId)
                ? new PhotoNotFoundException() : new RecipeNotFoundException());
    }

    /** Moves the photo to the front (it becomes the cover); the others keep their order. */
    @Transactional
    public PhotoList makeCover(long recipeId, long photoId) {
        lockRecipe(recipeId);
        int position = photos.findPosition(recipeId, photoId).orElseThrow(PhotoNotFoundException::new);
        int first = photos.findMinPosition(recipeId);
        if (position != first) {
            photos.move(photoId, first - 1);
        }
        return list(recipeId);
    }

    /** Deletes the photo; the next one becomes the cover when it was the cover. */
    @Transactional
    public PhotoList delete(long recipeId, long photoId) {
        lockRecipe(recipeId);
        if (photos.remove(recipeId, photoId) == 0) {
            throw new PhotoNotFoundException();
        }
        return list(recipeId);
    }

    private PhotoList list(long recipeId) {
        return new PhotoList(RecipeMapper.toPhotoRefs(photos.findIds(recipeId)));
    }

    private void lockRecipe(long recipeId) {
        recipes.findLockedById(recipeId).orElseThrow(RecipeNotFoundException::new);
    }
}
