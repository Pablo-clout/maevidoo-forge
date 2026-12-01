package app.maevidoo.commun;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;
import java.util.Set;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

/**
 * AC-11 : chaque clé de message citée dans le code Java existe dans {@code messages.properties}.
 * Convention : une clé s'écrit toujours en entier, entre guillemets, et commence par {@code erreur.}
 * (jamais construite par concaténation), pour que ce test la voie.
 */
class MessagesTest {

    private static final Path SOURCES = Path.of("src/main/java");
    private static final Pattern CLE = Pattern.compile("\"(erreur\\.[A-Za-z0-9_.]+)\"");

    @Test
    void chaqueCleUtiliseeExisteDansMessagesProperties() throws IOException {
        Set<String> utilisees = clesUtilisees();
        Properties messages = new Properties();
        try (InputStream flux = getClass().getResourceAsStream("/messages.properties")) {
            assertThat(flux).as("messages.properties").isNotNull();
            messages.load(new InputStreamReader(flux, StandardCharsets.UTF_8));
        }
        // Garde-fou : le balayage trouve bien les clés (sinon le test passerait à vide).
        assertThat(utilisees).contains("erreur.recette.titre.obligatoire", "erreur.erreur_interne.titre");
        assertThat(utilisees).allSatisfy(cle -> assertThat(messages.getProperty(cle)).as(cle).isNotBlank());
    }

    private static Set<String> clesUtilisees() throws IOException {
        Set<String> cles = new TreeSet<>();
        try (Stream<Path> fichiers = Files.walk(SOURCES)) {
            for (Path fichier : fichiers.filter(f -> f.toString().endsWith(".java")).toList()) {
                Matcher m = CLE.matcher(Files.readString(fichier, StandardCharsets.UTF_8));
                while (m.find()) {
                    cles.add(m.group(1));
                }
            }
        }
        return cles;
    }
}
