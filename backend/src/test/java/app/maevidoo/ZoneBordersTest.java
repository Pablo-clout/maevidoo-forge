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
 *   <li>no package outside those (only the application class and the architecture tests live at the root).</li>
 * </ul>
 * Exceptions: none (the {@code exceptions} register of {@code areas.json} is empty).
 */
class ZoneBordersTest {

    private static final String ROOT = "app.maevidoo";
    private static final String COMMON = "common";
    private static final List<String> ZONES = List.of("recipes", "nutrition");

    private static final JavaClasses CLASSES = new ClassFileImporter().importPackages(ROOT);

    /** {@code common}, a zone, {@code ""} for the root; empty outside {@code app.maevidoo}. */
    private static Optional<String> part(JavaClass javaClass) {
        String packageName = javaClass.getPackageName();
        if (packageName.equals(ROOT)) {
            return Optional.of("");
        }
        if (!packageName.startsWith(ROOT + ".")) {
            return Optional.empty();
        }
        String rest = packageName.substring(ROOT.length() + 1);
        int dot = rest.indexOf('.');
        return Optional.of(dot < 0 ? rest : rest.substring(0, dot));
    }

    @Test
    void classesAreImported() {
        assertThat(CLASSES.containPackage(ROOT + ".recipes")).isTrue();
        assertThat(CLASSES.containPackage(ROOT + ".nutrition")).isTrue();
        assertThat(CLASSES.containPackage(ROOT + "." + COMMON)).isTrue();
    }

    @Test
    void noPackageOutsideTheZonesAndCommon() {
        List<String> outsideMap = CLASSES.stream()
                .filter(c -> part(c).map(z -> !z.isEmpty() && !z.equals(COMMON) && !ZONES.contains(z)).orElse(true))
                .map(JavaClass::getName)
                .toList();
        assertThat(outsideMap).as("packages missing from the zone map").isEmpty();
    }

    @Test
    void aZoneUsesOnlyItselfCommonAndLibraries() {
        List<String> violations = CLASSES.stream()
                .filter(c -> part(c).filter(ZONES::contains).isPresent())
                .flatMap(c -> c.getDirectDependenciesFromSelf().stream()
                        .filter(d -> part(d.getTargetClass())
                                .filter(target -> !target.equals(COMMON) && !target.equals(part(c).orElseThrow()))
                                .isPresent())
                        .map(Dependency::getDescription))
                .distinct()
                .toList();
        assertThat(violations).as("imports between zones").isEmpty();
    }

    @Test
    void commonUsesNoZone() {
        List<String> violations = CLASSES.stream()
                .filter(c -> part(c).filter(COMMON::equals).isPresent())
                .flatMap(c -> c.getDirectDependenciesFromSelf().stream()
                        .filter(d -> part(d.getTargetClass()).filter(target -> !target.equals(COMMON)).isPresent())
                        .map(Dependency::getDescription))
                .distinct()
                .toList();
        assertThat(violations).as("common imports a zone").isEmpty();
    }
}
