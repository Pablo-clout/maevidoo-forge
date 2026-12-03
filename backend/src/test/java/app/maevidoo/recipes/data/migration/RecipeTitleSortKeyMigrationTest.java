package app.maevidoo.recipes.data.migration;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

/** Migration 2 on a database that already holds recipes (created by migration 1): the key is filled in. */
class RecipeTitleSortKeyMigrationTest {

    @Test
    void existingRecipesGetTheirSortKey() {
        DriverManagerDataSource dataSource = new DriverManagerDataSource(
                "jdbc:h2:mem:migration-test;DB_CLOSE_DELAY=-1", "sa", "");
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        flyway(dataSource, "1").migrate();
        jdbc.update("insert into recipe (title, servings, version, created_at, edited_at)"
                + " values ('Œufs à la neige', 4, 0, current_timestamp, current_timestamp),"
                + " ('Éclair', 2, 0, current_timestamp, current_timestamp)");

        flyway(dataSource, "latest").migrate();

        List<String> keys = jdbc.queryForList("select title_sort_key from recipe order by id", String.class);
        assertThat(keys).containsExactly("oeufs a la neige", "eclair");
    }

    private static Flyway flyway(DriverManagerDataSource dataSource, String target) {
        return Flyway.configure()
                .dataSource(dataSource)
                .javaMigrations(new RecipeTitleSortKeyMigration())
                .target(target)
                .load();
    }
}
