package app.maevidoo.recipes.data.migration;

import app.maevidoo.recipes.api.RecipeCategory;
import app.maevidoo.recipes.data.SearchText;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.flywaydb.core.api.MigrationVersion;
import org.flywaydb.core.api.migration.Context;
import org.flywaydb.core.api.migration.JavaMigration;
import org.springframework.stereotype.Component;

/**
 * Flyway migration 3 (recipes zone): the category of a recipe ({@code recipe.category}, the recipes
 * already stored become {@link RecipeCategory#OTHER}), its tags (table {@code recipe_tag}, each with the
 * folded key its suggestions search on) and the text
 * the search looks into ({@code recipe.search_text}, filled here from the title and the ingredient names).
 * Written in Java because {@link SearchText} folds accents, which SQL could not do the same way.
 */
@Component
class RecipeCategoryTagsSearchMigration implements JavaMigration {

    private static final MigrationVersion VERSION = MigrationVersion.fromVersion("3");
    private static final String DESCRIPTION = "recipes category tags search text";
    /*
     * The columns as this migration created them: written here, never read from constants of the live code, so
     * that changing those later does not change what this migration did (a wider column is a new migration).
     */
    private static final int CATEGORY_LENGTH = 20;
    /** {@code RecipeCategory.OTHER} as stored when this migration ran (by its name). */
    private static final String CATEGORY_OTHER = "OTHER";
    private static final int TAG_LENGTH = 30;
    private static final int FOLD_KEY_LENGTH = 60;
    private static final int SEARCH_TEXT_LENGTH = 13_000;

    @Override
    public MigrationVersion getVersion() {
        return VERSION;
    }

    @Override
    public String getDescription() {
        return DESCRIPTION;
    }

    /** No checksum: the code of a migration already applied is not compared (as with {@code BaseJavaMigration}). */
    @Override
    public Integer getChecksum() {
        return null;
    }

    @Override
    public boolean canExecuteInTransaction() {
        return true;
    }

    @Override
    public void migrate(Context context) throws SQLException {
        Connection connection = context.getConnection();
        try (Statement ddl = connection.createStatement()) {
            ddl.execute("ALTER TABLE recipe ADD COLUMN category VARCHAR(" + CATEGORY_LENGTH + ")");
            ddl.execute("UPDATE recipe SET category = '" + CATEGORY_OTHER + "'");
            ddl.execute("ALTER TABLE recipe ALTER COLUMN category SET NOT NULL");
            ddl.execute("CREATE INDEX recipe_category ON recipe (category)");
            ddl.execute("CREATE TABLE recipe_tag ("
                    + "recipe_id BIGINT NOT NULL REFERENCES recipe (id) ON DELETE CASCADE, "
                    + "position INTEGER NOT NULL, "
                    + "name VARCHAR(" + TAG_LENGTH + ") NOT NULL, "
                    + "fold_key VARCHAR(" + FOLD_KEY_LENGTH + ") NOT NULL, "
                    + "PRIMARY KEY (recipe_id, position))");
            ddl.execute("CREATE INDEX recipe_tag_name ON recipe_tag (name)");
            ddl.execute("CREATE INDEX recipe_tag_fold_key ON recipe_tag (fold_key)");
            ddl.execute("ALTER TABLE recipe ADD COLUMN search_text VARCHAR(" + SEARCH_TEXT_LENGTH + ")");
        }
        fillSearchText(connection);
        try (Statement ddl = connection.createStatement()) {
            ddl.execute("ALTER TABLE recipe ALTER COLUMN search_text SET NOT NULL");
        }
    }

    /** No recipe has a tag yet: the text is the title and the ingredient names, in their order. */
    private static void fillSearchText(Connection connection) throws SQLException {
        Map<Long, String> titles = new LinkedHashMap<>();
        Map<Long, List<String>> names = new LinkedHashMap<>();
        try (Statement select = connection.createStatement();
             ResultSet rows = select.executeQuery("SELECT id, title FROM recipe")) {
            while (rows.next()) {
                titles.put(rows.getLong("id"), rows.getString("title"));
            }
        }
        try (Statement select = connection.createStatement();
             ResultSet rows = select.executeQuery(
                     "SELECT recipe_id, name FROM recipe_ingredient ORDER BY recipe_id, position")) {
            while (rows.next()) {
                names.computeIfAbsent(rows.getLong("recipe_id"), id -> new ArrayList<>()).add(rows.getString("name"));
            }
        }
        try (PreparedStatement update = connection.prepareStatement("UPDATE recipe SET search_text = ? WHERE id = ?")) {
            for (Map.Entry<Long, String> recipe : titles.entrySet()) {
                update.setString(1, SearchText.of(recipe.getValue(), names.getOrDefault(recipe.getKey(), List.of()), List.of()));
                update.setLong(2, recipe.getKey());
                update.addBatch();
            }
            update.executeBatch();
        }
    }
}
