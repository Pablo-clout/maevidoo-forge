package app.maevidoo.recipes.data;

import app.maevidoo.common.business.TextFold;
import app.maevidoo.recipes.api.TagSummary;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Storage of the recipes. The list is read through {@link RecipeSpecifications}. */
public interface RecipeRepository extends JpaRepository<RecipeEntity, Long>, JpaSpecificationExecutor<RecipeEntity> {

    /**
     * One page of the tags in use whose {@link TextFold} key holds {@code pattern} (a LIKE pattern, escaped
     * with a backslash), the most used first, then by name; each with the number of recipes that carry it.
     */
    @Query(value = "select new app.maevidoo.recipes.api.TagSummary(t.name, count(r))"
            + " from RecipeEntity r join r.tags t where t.foldKey like :pattern escape '\\'"
            + " group by t.name order by count(r) desc, t.name",
            countQuery = "select count(distinct t.name) from RecipeEntity r join r.tags t"
                    + " where t.foldKey like :pattern escape '\\'")
    Page<TagSummary> findTags(@Param("pattern") String pattern, Pageable pageable);

    /** Deletes in one query; ingredients, steps and tags go through the foreign key. Returns the number of rows. */
    @Modifying
    @Query("delete from RecipeEntity r where r.id = :id")
    int removeById(@Param("id") long id);
}
