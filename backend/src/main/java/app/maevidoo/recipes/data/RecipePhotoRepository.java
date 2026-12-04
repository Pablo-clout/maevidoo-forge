package app.maevidoo.recipes.data;

import app.maevidoo.recipes.api.PhotoContent;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Storage of the photos of the recipes. Every read names its columns: the bytes are read only by
 * {@link #findContent} and {@link #findThumbnail}, never when listing ids.
 */
public interface RecipePhotoRepository extends JpaRepository<RecipePhotoEntity, Long> {

    /** The ids of the photos of a recipe, cover first. */
    @Query("select p.id from RecipePhotoEntity p where p.recipeId = :recipeId order by p.position")
    List<Long> findIds(@Param("recipeId") long recipeId);

    /** The cover of each of these recipes that has a photo, in one query (the list never asks per recipe). */
    @Query("select new app.maevidoo.recipes.data.RecipeCover(p.recipeId, p.id) from RecipePhotoEntity p"
            + " where p.recipeId in :recipeIds and p.position ="
            + " (select min(q.position) from RecipePhotoEntity q where q.recipeId = p.recipeId)")
    List<RecipeCover> findCovers(@Param("recipeIds") Collection<Long> recipeIds);

    /** The position of a photo of this recipe; empty when the photo is unknown or another recipe's. */
    @Query("select p.position from RecipePhotoEntity p where p.id = :photoId and p.recipeId = :recipeId")
    Optional<Integer> findPosition(@Param("recipeId") long recipeId, @Param("photoId") long photoId);

    /** Lowest position of a recipe's photos, null when it has none. */
    @Query("select min(p.position) from RecipePhotoEntity p where p.recipeId = :recipeId")
    Integer findMinPosition(@Param("recipeId") long recipeId);

    /** Highest position of a recipe's photos, null when it has none. */
    @Query("select max(p.position) from RecipePhotoEntity p where p.recipeId = :recipeId")
    Integer findMaxPosition(@Param("recipeId") long recipeId);

    @Query("select count(p) from RecipePhotoEntity p where p.recipeId = :recipeId")
    long countByRecipe(@Param("recipeId") long recipeId);

    /** The image as sent, with its format. */
    @Query("select new app.maevidoo.recipes.api.PhotoContent(p.format, p.content) from RecipePhotoEntity p"
            + " where p.id = :photoId and p.recipeId = :recipeId")
    Optional<PhotoContent> findContent(@Param("recipeId") long recipeId, @Param("photoId") long photoId);

    /** The thumbnail, always a JPEG. */
    @Query("select p.thumbnail from RecipePhotoEntity p where p.id = :photoId and p.recipeId = :recipeId")
    Optional<byte[]> findThumbnail(@Param("recipeId") long recipeId, @Param("photoId") long photoId);

    /** Moves a photo to {@code position} without loading its bytes. */
    @Modifying
    @Query("update RecipePhotoEntity p set p.position = :position where p.id = :photoId")
    int move(@Param("photoId") long photoId, @Param("position") int position);

    /** Deletes a photo of this recipe; returns the number of rows (0: unknown or another recipe's). */
    @Modifying
    @Query("delete from RecipePhotoEntity p where p.id = :photoId and p.recipeId = :recipeId")
    int remove(@Param("recipeId") long recipeId, @Param("photoId") long photoId);
}
