package app.maevidoo.nutrition.data;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;

/** The hand-written data files: every code is one of the table, and the name copied beside it is its name. */
class NutritionFilesTest {

    private static final CiqualTable TABLE = new CiqualTable();
    private static final NutritionFiles FILES = new NutritionFiles();
    private static final int DEFAULT_FOODS_MIN = 60;

    @Test
    void defaultFoodsCoverTheCommonIngredients() {
        assertThat(FILES.defaultFoods().stream().map(DefaultFood::ingredient).distinct().count())
                .isGreaterThanOrEqualTo(DEFAULT_FOODS_MIN);
        assertThat(FILES.defaultFoods().stream().map(DefaultFood::ingredient)).contains("farine", "sucre", "beurre",
                "oeuf", "lait", "crème", "huile d'olive", "sel", "poivre", "oignon", "ail", "tomate", "pomme de terre",
                "carotte", "riz", "pâtes", "chocolat");
    }

    @Test
    void everyFoodCodeExistsWithTheNameWrittenBesideIt() {
        assertNamesMatch(NutritionFiles.DEFAULT_FOODS, List.of("ingredient", "code", "food"), 1, 2);
        assertNamesMatch(NutritionFiles.PIECES, List.of("code", "grams", "food"), 0, 2);
        assertNamesMatch(NutritionFiles.UNIT_FOODS, List.of("ingredient", "unit", "code", "food"), 2, 3);
        assertThat(FILES.unitFoods()).isNotEmpty();
        assertThat(FILES.defaultFoods()).filteredOn(d -> !d.isNone())
                .allSatisfy(d -> assertThat(TABLE.find(d.code())).as(d.ingredient()).isPresent());
        assertThat(FILES.pieces().keySet()).allSatisfy(code -> assertThat(TABLE.find(code)).as(code).isPresent());
    }

    @Test
    void unitsHaveAPositiveWeight() {
        assertThat(FILES.units()).isNotEmpty().allSatisfy(u -> assertThat(u.grams()).isPositive());
        assertThat(FILES.pieces().values()).allSatisfy(g -> assertThat(g).isPositive());
    }

    // nutrition/T04 AC-1: the notes asked for by the owner are in the file
    @Test
    void noteWords() {
        assertThat(NutritionFiles.noteWords()).contains("facultatif", "optionnel", "environ", "pour", "selon", "au goût");
        assertThat(FILES.unitFoods()).allSatisfy(u -> assertThat(FILES.units().stream().map(UnitWeight::unit))
                .as(u.ingredient()).contains(u.unit()));
    }

    // nutrition/T04 mend N7: the units are read once, for the component and the static choice key alike
    @Test
    void theUnitsAreReadOnce() {
        assertThat(new NutritionFiles().units()).isSameAs(FILES.units()).isSameAs(NutritionFiles.sharedUnits());
    }

    private static void assertNamesMatch(String path, List<String> header, int codeColumn, int nameColumn) {
        Map<String, String> names = TABLE.foods().stream().collect(Collectors.toMap(CiqualFood::code, CiqualFood::name));
        for (List<String> row : CsvFile.read(path, header)) {
            if (row.get(codeColumn).equals(DefaultFood.NONE)) {
                assertThat(row.get(nameColumn)).as(path + " " + row).isEqualTo(DefaultFood.NONE);
                continue;
            }
            assertThat(names.get(row.get(codeColumn))).as(path + " " + row).isEqualTo(row.get(nameColumn));
        }
    }
}
