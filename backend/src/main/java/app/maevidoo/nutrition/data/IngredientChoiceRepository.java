package app.maevidoo.nutrition.data;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** The cook's food choices, by folded ingredient name. */
public interface IngredientChoiceRepository extends JpaRepository<IngredientChoiceEntity, String> {

    /**
     * Sets the food of this key in one statement: inserts the choice, or updates it when the key exists
     * (standard SQL {@code MERGE}, H2 and PostgreSQL 15+). Two first choices of one key at the same instant can
     * still both try the insert: the caller retries once, and the retry updates.
     */
    @Modifying
    @Query(nativeQuery = true, value = """
            MERGE INTO nutrition_ingredient_choice c
            USING (SELECT CAST(:key AS VARCHAR(240)) AS ingredient_key, CAST(:code AS VARCHAR(10)) AS food_code) s
            ON c.ingredient_key = s.ingredient_key
            WHEN MATCHED THEN UPDATE SET food_code = s.food_code
            WHEN NOT MATCHED THEN INSERT (ingredient_key, food_code) VALUES (s.ingredient_key, s.food_code)
            """)
    void upsert(@Param("key") String key, @Param("code") String code);

    /** Removes the choice of this key, if any; returns how many rows went (0 or 1). */
    @Modifying
    @Query("delete from IngredientChoiceEntity c where c.ingredientKey = :key")
    int removeByKey(@Param("key") String key);
}
