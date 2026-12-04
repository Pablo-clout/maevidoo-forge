package app.maevidoo.recipes.data;

import app.maevidoo.recipes.api.PhotoFormat;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * A photo of a recipe ({@code recipe_photo}): the image as sent and its thumbnail. Not mapped on
 * {@link RecipeEntity}, so that reading a recipe never loads image bytes; {@link RecipePhotoRepository}
 * reads ids and bytes with dedicated queries. The lowest {@code position} of a recipe is its cover.
 */
@Entity
@Table(name = "recipe_photo")
public class RecipePhotoEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "recipe_id", nullable = false)
    private long recipeId;

    @Column(name = "position", nullable = false)
    private int position;

    @Enumerated(EnumType.STRING)
    @Column(name = "format", length = 10, nullable = false)
    private PhotoFormat format;

    @Column(name = "content", nullable = false)
    private byte[] content;

    @Column(name = "thumbnail", nullable = false)
    private byte[] thumbnail;

    protected RecipePhotoEntity() {
        // for JPA
    }

    /** A new photo of {@code recipeId} at {@code position}; the thumbnail is always a JPEG. */
    public RecipePhotoEntity(long recipeId, int position, PhotoFormat format, byte[] content, byte[] thumbnail) {
        this.recipeId = recipeId;
        this.position = position;
        this.format = format;
        this.content = content;
        this.thumbnail = thumbnail;
    }

    public Long id() {
        return id;
    }
}
