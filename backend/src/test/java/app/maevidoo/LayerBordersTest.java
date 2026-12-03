package app.maevidoo;

import static com.tngtech.archunit.base.DescribedPredicate.not;
import static com.tngtech.archunit.core.domain.JavaClass.Predicates.equivalentTo;
import static com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAnyPackage;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

import app.maevidoo.common.business.TextFold;
import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import org.junit.jupiter.api.Test;

/**
 * The layers of each zone and of {@code common} ({@code forge/packs/java/rules/architecture.md} § II),
 * held by ArchUnit on the main code:
 * <ul>
 *   <li>{@code api}: the HTTP contract (records, shared enums); uses no other layer, no web nor persistence;</li>
 *   <li>{@code data}: entities and repositories; uses only {@code api}, and {@link TextFold} of {@code common}
 *       (the shared folding rule its sort and search keys are written with);</li>
 *   <li>{@code business}: rules and use cases; never the web layer nor Spring Web/HTTP types;</li>
 *   <li>{@code service}: REST controllers, error handler, wiring; never {@code data} directly.</li>
 * </ul>
 */
class LayerBordersTest {

    private static final String ROOT = "app.maevidoo";
    private static final String API = "app.maevidoo..api..";
    private static final String BUSINESS = "app.maevidoo..business..";
    private static final String DATA = "app.maevidoo..data..";
    private static final String SERVICE = "app.maevidoo..service..";
    private static final String[] WEB = {"org.springframework.web..", "org.springframework.http..", "jakarta.servlet.."};

    private static final JavaClasses MAIN = new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages(ROOT);

    @Test
    void everyClassOfAZoneOrCommonLivesInALayer() {
        classes().that().resideInAnyPackage(ROOT + ".*..").and().doNotHaveSimpleName("MaevidooApplication")
                .should().resideInAnyPackage(API, BUSINESS, DATA, SERVICE)
                .check(MAIN);
    }

    @Test
    void apiDependsOnNoOtherLayer() {
        noClasses().that().resideInAPackage(API)
                .should().dependOnClassesThat().resideInAnyPackage(BUSINESS, DATA, SERVICE)
                .orShould().dependOnClassesThat().resideInAnyPackage(WEB)
                .orShould().dependOnClassesThat().resideInAPackage("jakarta.persistence..")
                .check(MAIN);
    }

    @Test
    void dataUsesOnlyApi() {
        noClasses().that().resideInAPackage(DATA)
                .should().dependOnClassesThat(resideInAnyPackage(BUSINESS, SERVICE).and(not(equivalentTo(TextFold.class))))
                .orShould().dependOnClassesThat().resideInAnyPackage(WEB)
                .check(MAIN);
    }

    @Test
    void businessKnowsNothingOfTheWeb() {
        noClasses().that().resideInAPackage(BUSINESS)
                .should().dependOnClassesThat().resideInAPackage(SERVICE)
                .orShould().dependOnClassesThat().resideInAnyPackage(WEB)
                .check(MAIN);
    }

    @Test
    void serviceNeverReachesDataDirectly() {
        noClasses().that().resideInAPackage(SERVICE)
                .should().dependOnClassesThat().resideInAPackage(DATA)
                .check(MAIN);
    }
}
