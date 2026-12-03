package app.maevidoo.recipes.data;

import app.maevidoo.recipes.api.RecipeSummary;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Storage of the recipes. */
public interface RecipeRepository extends JpaRepository<RecipeEntity, Long> {

    /** The summary of each recipe, without loading ingredients or steps. */
    @Query("select new app.maevidoo.recipes.api.RecipeSummary(r.id, r.title, r.servings, r.editedAt)"
            + " from RecipeEntity r")
    List<RecipeSummary> findSummaries();

    /** Deletes in one query; ingredients and steps go through the foreign key. Returns the number of rows. */
    @Modifying
    @Query("delete from RecipeEntity r where r.id = :id")
    int removeById(@Param("id") long id);
}
