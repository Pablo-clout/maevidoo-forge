package app.maevidoo.recipes.data;

import app.maevidoo.recipes.api.RecipeSummary;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Storage of the recipes. */
public interface RecipeRepository extends JpaRepository<RecipeEntity, Long> {

    /**
     * One page of the recipe summaries, without loading ingredients or steps, sorted by title
     * ignoring case and accents ({@link TitleSortKey}), then by id so that the order is stable.
     */
    @Query(value = "select new app.maevidoo.recipes.api.RecipeSummary(r.id, r.title, r.servings, r.editedAt)"
            + " from RecipeEntity r order by r.titleSortKey, r.id",
            countQuery = "select count(r) from RecipeEntity r")
    Page<RecipeSummary> findSummaries(Pageable pageable);

    /** Deletes in one query; ingredients and steps go through the foreign key. Returns the number of rows. */
    @Modifying
    @Query("delete from RecipeEntity r where r.id = :id")
    int removeById(@Param("id") long id);
}
