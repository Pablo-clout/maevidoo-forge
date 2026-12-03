package app.maevidoo.recipes.data.migration;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

/** AC-8: migration 3 on a database that already holds recipes keeps them, files them under "other", makes them findable. */
class RecipeCategoryTagsSearchMigrationTest {

    @Test
    void existingRecipesGetACategoryAndASearchText() {
        DriverManagerDataSource dataSource = new DriverManagerDataSource(
                "jdbc:h2:mem:migration-3-test;DB_CLOSE_DELAY=-1", "sa", "");
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        flyway(dataSource, "2").migrate();
        jdbc.update("insert into recipe (title, title_sort_key, servings, version, created_at, edited_at)"
                + " values ('Œufs à la neige', 'oeufs a la neige', 4, 0, current_timestamp, current_timestamp),"
                + " ('Vide', 'vide', 2, 0, current_timestamp, current_timestamp)");
        jdbc.update("insert into recipe_ingredient (recipe_id, position, name) values"
                + " ((select id from recipe where title = 'Œufs à la neige'), 0, 'Crème anglaise'),"
                + " ((select id from recipe where title = 'Œufs à la neige'), 1, 'Sucre')");

        flyway(dataSource, "latest").migrate();

        List<Map<String, Object>> rows = jdbc.queryForList("select title, category, search_text from recipe order by id");
        assertThat(rows).extracting(r -> r.get("TITLE")).containsExactly("Œufs à la neige", "Vide");
        assertThat(rows).extracting(r -> r.get("CATEGORY")).containsExactly("OTHER", "OTHER");
        assertThat(rows).extracting(r -> r.get("SEARCH_TEXT"))
                .containsExactly("oeufs a la neige\ncreme anglaise\nsucre", "vide");
        assertThat(jdbc.queryForObject("select count(*) from recipe_tag", Integer.class)).isZero();
    }

    private static Flyway flyway(DriverManagerDataSource dataSource, String target) {
        return Flyway.configure()
                .dataSource(dataSource)
                .javaMigrations(new RecipeTitleSortKeyMigration(), new RecipeCategoryTagsSearchMigration())
                .target(target)
                .load();
    }
}
