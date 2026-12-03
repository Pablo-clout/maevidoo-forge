package app.maevidoo.nutrition.data;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** The cook's food choices, by folded ingredient name. */
public interface IngredientChoiceRepository extends JpaRepository<IngredientChoiceEntity, String> {

    /** Removes the choice of this key, if any; returns how many rows went (0 or 1). */
    @Modifying
    @Query("delete from IngredientChoiceEntity c where c.ingredientKey = :key")
    int removeByKey(@Param("key") String key);
}
