package app.maevidoo.recipes.data.migration;

import static org.assertj.core.api.Assertions.assertThat;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

/** AC-6: migration 5 on a database that already holds recipes keeps them and adds their (empty) photos. */
class RecipePhotosMigrationTest {

    @Test
    void existingRecipesAreKeptAndCanHavePhotos() {
        DriverManagerDataSource dataSource = new DriverManagerDataSource(
                "jdbc:h2:mem:migration-5-test;DB_CLOSE_DELAY=-1", "sa", "");
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        flyway(dataSource, "4").migrate();
        jdbc.update("insert into recipe (title, title_sort_key, search_text, category, servings, version, created_at,"
                + " edited_at) values ('Tarte', 'tarte', 'tarte', 'DESSERT', 4, 3, current_timestamp, current_timestamp)");
        long recipe = jdbc.queryForObject("select id from recipe", Long.class);
        jdbc.update("insert into recipe_tag (recipe_id, position, name, fold_key) values (?, 0, 'été', 'ete')", recipe);

        flyway(dataSource, "latest").migrate();

        assertThat(jdbc.queryForList("select \"version\" from \"flyway_schema_history\" where \"success\"", String.class))
                .contains("5");
        assertThat(jdbc.queryForObject("select title from recipe", String.class)).isEqualTo("Tarte");
        assertThat(jdbc.queryForObject("select version from recipe", Long.class)).isEqualTo(3);
        assertThat(jdbc.queryForObject("select count(*) from recipe_tag", Long.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from recipe_photo", Long.class)).isZero();

        byte[] bytes = new byte[6 * 1024 * 1024]; // more than a photo: the columns hold any accepted size
        jdbc.update("insert into recipe_photo (recipe_id, position, format, content, thumbnail) values (?, 0, 'JPEG', ?, ?)",
                recipe, bytes, new byte[] {1});
        assertThat(jdbc.queryForObject("select length(content) from recipe_photo", Long.class)).isEqualTo(bytes.length);
        jdbc.update("delete from recipe");
        assertThat(jdbc.queryForObject("select count(*) from recipe_photo", Long.class)).isZero();
    }

    private static Flyway flyway(DriverManagerDataSource dataSource, String target) {
        return Flyway.configure()
                .dataSource(dataSource)
                .javaMigrations(new RecipeTitleSortKeyMigration(), new RecipeCategoryTagsSearchMigration())
                .target(target)
                .load();
    }
}
