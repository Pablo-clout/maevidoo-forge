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
 * The zones import rule ({@code forge/packs/core/rules/areas.md} § 1), held by ArchUnit on the main code and the tests:
 * <ul>
 *   <li>a class of {@code app.maevidoo.<zone>} only uses its zone, {@code app.maevidoo.common} and libraries;</li>
 *   <li>{@code app.maevidoo.common} uses no zone;</li>
 *   <li>no package outside those (only the application class and this test live at the root).</li>
 * </ul>
 * Exceptions: none (the {@code exceptions} register of {@code areas.json} is empty).
 */
class ZoneBordersTest {

    private static final String Root = "app.maevidoo";
    private static final String Common = "common";
    private static final List<String> Zones = List.of("recipes");

    private static final JavaClasses CLASSES = new ClassFileImporter().importPackages(Root);

        /** {@code common}, a zone, {@code ""} for the root; empty outside {@code app.maevidoo}. */
    private static Optional<String> partie(JavaClass classe) {
        String paquet = classe.getPackageName();
        if (paquet.equals(Root)) {
            return Optional.of("");
        }
        if (!paquet.startsWith(Root + ".")) {
            return Optional.empty();
        }
        String reste = paquet.substring(Root.length() + 1);
        int point = reste.indexOf('.');
        return Optional.of(point < 0 ? reste : reste.substring(0, point));
    }

    @Test
    void lesClassesSontImportees() {
        assertThat(CLASSES.containPackage(Root + ".recipes")).isTrue();
        assertThat(CLASSES.containPackage(Root + "." + Common)).isTrue();
    }

    @Test
    void nonePaquetHorsDesZonesEtDuCommon() {
        List<String> horsCard = CLASSES.stream()
                .filter(c -> partie(c).map(z -> !z.isEmpty() && !z.equals(Common) && !Zones.contains(z)).orElse(true))
                .map(JavaClass::getName)
                .toList();
                assertThat(horsCard).as("packages missing from the zone map").isEmpty();
    }

    @Test
    void uneZoneNUtiliseQueSaZoneLeCommonEtDesBibliotheques() {
        List<String> violations = CLASSES.stream()
                .filter(c -> partie(c).filter(Zones::contains).isPresent())
                .flatMap(c -> c.getDirectDependenciesFromSelf().stream()
                        .filter(d -> partie(d.getTargetClass())
                                .filter(cible -> !cible.equals(Common) && !cible.equals(partie(c).orElseThrow()))
                                .isPresent())
                        .map(Dependency::getDescription))
                .distinct()
                .toList();
        assertThat(violations).as("imports between zones").isEmpty();
    }

    @Test
    void leCommonNUtiliseNoneZone() {
        List<String> violations = CLASSES.stream()
                .filter(c -> partie(c).filter(Common::equals).isPresent())
                .flatMap(c -> c.getDirectDependenciesFromSelf().stream()
                        .filter(d -> partie(d.getTargetClass()).filter(cible -> !cible.equals(Common)).isPresent())
                        .map(Dependency::getDescription))
                .distinct()
                .toList();
                assertThat(violations).as("common imports a zone").isEmpty();
    }
}
