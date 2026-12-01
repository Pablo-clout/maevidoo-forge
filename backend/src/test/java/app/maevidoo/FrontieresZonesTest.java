package app.maevidoo;

import static org.assertj.core.api.Assertions.assertThat;

import com.tngtech.archunit.core.domain.Dependency;
import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

/**
 * La règle d'import des zones ({@code forge/packs/core/rules/areas.md} § 1), tenue par ArchUnit sur le code
 * principal et les tests :
 * <ul>
 *   <li>une classe de {@code app.maevidoo.<zone>} n'utilise que sa zone, {@code app.maevidoo.commun} et des bibliothèques ;</li>
 *   <li>{@code app.maevidoo.commun} n'utilise aucune zone ;</li>
 *   <li>aucun paquet hors de ceux-là (seules la classe d'application et ce test vivent à la racine).</li>
 * </ul>
 * Exceptions : aucune (registre {@code exceptions} de {@code areas.json}, vide).
 */
class FrontieresZonesTest {

    private static final String RACINE = "app.maevidoo";
    private static final String COMMUN = "commun";
    private static final List<String> ZONES = List.of("recettes");

    private static final JavaClasses CLASSES = new ClassFileImporter().importPackages(RACINE);

    /** {@code commun}, une zone, {@code ""} pour la racine ; vide hors de {@code app.maevidoo}. */
    private static Optional<String> partie(JavaClass classe) {
        String paquet = classe.getPackageName();
        if (paquet.equals(RACINE)) {
            return Optional.of("");
        }
        if (!paquet.startsWith(RACINE + ".")) {
            return Optional.empty();
        }
        String reste = paquet.substring(RACINE.length() + 1);
        int point = reste.indexOf('.');
        return Optional.of(point < 0 ? reste : reste.substring(0, point));
    }

    @Test
    void lesClassesSontImportees() {
        assertThat(CLASSES.containPackage(RACINE + ".recettes")).isTrue();
        assertThat(CLASSES.containPackage(RACINE + "." + COMMUN)).isTrue();
    }

    @Test
    void aucunPaquetHorsDesZonesEtDuCommun() {
        List<String> horsCarte = CLASSES.stream()
                .filter(c -> partie(c).map(z -> !z.isEmpty() && !z.equals(COMMUN) && !ZONES.contains(z)).orElse(true))
                .map(JavaClass::getName)
                .toList();
        assertThat(horsCarte).as("paquets absents de la carte des zones").isEmpty();
    }

    @Test
    void uneZoneNUtiliseQueSaZoneLeCommunEtDesBibliotheques() {
        List<String> violations = CLASSES.stream()
                .filter(c -> partie(c).filter(ZONES::contains).isPresent())
                .flatMap(c -> c.getDirectDependenciesFromSelf().stream()
                        .filter(d -> partie(d.getTargetClass())
                                .filter(cible -> !cible.equals(COMMUN) && !cible.equals(partie(c).orElseThrow()))
                                .isPresent())
                        .map(Dependency::getDescription))
                .distinct()
                .toList();
        assertThat(violations).as("imports entre zones").isEmpty();
    }

    @Test
    void leCommunNUtiliseAucuneZone() {
        List<String> violations = CLASSES.stream()
                .filter(c -> partie(c).filter(COMMUN::equals).isPresent())
                .flatMap(c -> c.getDirectDependenciesFromSelf().stream()
                        .filter(d -> partie(d.getTargetClass()).filter(cible -> !cible.equals(COMMUN)).isPresent())
                        .map(Dependency::getDescription))
                .distinct()
                .toList();
        assertThat(violations).as("le commun importe une zone").isEmpty();
    }
}
