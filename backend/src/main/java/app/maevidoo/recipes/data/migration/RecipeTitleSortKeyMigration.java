package app.maevidoo.recipes.data.migration;

import app.maevidoo.recipes.data.TitleSortKey;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import org.flywaydb.core.api.MigrationVersion;
import org.flywaydb.core.api.migration.Context;
import org.flywaydb.core.api.migration.JavaMigration;
import org.springframework.stereotype.Component;

/**
 * Flyway migration 2 (recipes zone): adds {@code recipe.title_sort_key}, the key the paged list is
 * sorted on, and fills it for the recipes already stored. Written in Java, not SQL, because the key
 * comes from {@link TitleSortKey} (accents removed): SQL could not compute the same value.
 * Spring Boot hands every {@code JavaMigration} bean to Flyway. Implements the interface rather than
 * {@code BaseJavaMigration}, which reads the version from a class name such as {@code V2__…}.
 */
@Component
class RecipeTitleSortKeyMigration implements JavaMigration {

    private static final MigrationVersion VERSION = MigrationVersion.fromVersion("2");
    private static final String DESCRIPTION = "recipes title sort key";
    /**
     * Length of the column as this migration created it: written here, never read from a constant of the live
     * code, so that changing that constant later does not change what this migration did (a wider column is a
     * new migration).
     */
    private static final int TITLE_SORT_KEY_LENGTH = 500;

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
            ddl.execute("ALTER TABLE recipe ADD COLUMN title_sort_key VARCHAR(" + TITLE_SORT_KEY_LENGTH + ")");
        }
        try (Statement select = connection.createStatement();
             ResultSet rows = select.executeQuery("SELECT id, title FROM recipe");
             PreparedStatement update = connection.prepareStatement("UPDATE recipe SET title_sort_key = ? WHERE id = ?")) {
            while (rows.next()) {
                update.setString(1, TitleSortKey.of(rows.getString("title")));
                update.setLong(2, rows.getLong("id"));
                update.addBatch();
            }
            update.executeBatch();
        }
        try (Statement ddl = connection.createStatement()) {
            ddl.execute("ALTER TABLE recipe ALTER COLUMN title_sort_key SET NOT NULL");
            ddl.execute("CREATE INDEX recipe_title_sort_key ON recipe (title_sort_key, id)");
        }
    }
}
