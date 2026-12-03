package app.maevidoo.nutrition.data;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

/**
 * AC-5: migration 4 on an empty database creates the table of the choices (its SQL migrations only:
 * versions 2 and 3 are Java migrations of the recipes zone, which this zone does not import).
 */
class IngredientChoiceMigrationTest {

    @Test
    void createsTheChoiceTableOnAnEmptyDatabase() {
        DriverManagerDataSource dataSource = new DriverManagerDataSource(
                "jdbc:h2:mem:nutrition-migration-test;DB_CLOSE_DELAY=-1", "sa", "");
        Flyway.configure().dataSource(dataSource).load().migrate();
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);

        assertThat(jdbc.queryForList("select \"version\" from \"flyway_schema_history\" where \"success\"", String.class))
                .contains("4");
        jdbc.update("insert into nutrition_ingredient_choice (ingredient_key, food_code) values (?, ?)",
                "oe".repeat(120), "22000");
        assertThat(jdbc.queryForObject("select food_code from nutrition_ingredient_choice", String.class)).isEqualTo("22000");
        assertThatThrownBy(() -> jdbc.update(
                "insert into nutrition_ingredient_choice (ingredient_key, food_code) values (?, ?)", "oe".repeat(120), "9436"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
