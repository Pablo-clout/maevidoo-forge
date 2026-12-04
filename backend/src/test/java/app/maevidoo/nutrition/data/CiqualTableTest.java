package app.maevidoo.nutrition.data;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;

/** AC-1: the CSV written by {@code tools/ciqual-import.mjs} holds the 3 484 foods, read with their values. */
class CiqualTableTest {

    private static final int FOODS = 3484;
    private static final CiqualTable TABLE = new CiqualTable();

    @Test
    void oneLinePerFoodAfterTheHeader() throws IOException {
        try (InputStream stream = getClass().getResourceAsStream("/" + CiqualTable.PATH)) {
            assertThat(stream).isNotNull();
            String text = new String(stream.readAllBytes(), StandardCharsets.UTF_8);
            assertThat(text.lines()).hasSize(FOODS + 1);
            assertThat(text.lines().findFirst()).hasValue(
                    "code,name,energyKcal,protein,carbohydrates,sugars,fat,saturatedFat,fibre,salt");
        }
        assertThat(TABLE.foods()).hasSize(FOODS);
    }

    @Test
    void flourT55() {
        CiqualFood flour = TABLE.find("9436").orElseThrow();
        assertThat(flour.name()).isEqualTo("Farine de blé tendre ou froment T55 (pour pains)");
        assertValues(flour, "350", "9.03", "73.7", "1.5", "1", "0.19", "3.2", "0"); // salt "< 0.13" counts 0
    }

    @Test
    void unsaltedButterKeepsTheCommaOfItsName() {
        CiqualFood butter = TABLE.find("16400").orElseThrow();
        assertThat(butter.name()).isEqualTo("Beurre à 80% MG minimum, doux");
        assertValues(butter, "753", "0.64", "0.71", "0.71", "83", "60", "0", "0.035");
    }

    @Test
    void whiteSugar() {
        CiqualFood sugar = TABLE.find("31016").orElseThrow();
        assertThat(sugar.name()).isEqualTo("Sucre blanc");
        assertValues(sugar, "399", "0", "99.7", "99.7", "0", "0", "0", "0.0054");
    }

    @Test
    void aLineBreakInANameBecomesASpace() {
        assertThat(TABLE.find("8406").orElseThrow().name()).isEqualTo("Salade de museau de porc, avec sauce, préemballée");
        assertThat(TABLE.foods()).noneMatch(f -> f.name().contains("\n"));
    }

    @Test
    void ciqualMarkers() {
        assertThat(CiqualTable.value("-")).isNull();
        assertThat(CiqualTable.value("traces")).isZero();
        assertThat(CiqualTable.value("< 0.5")).isZero();
        assertThat(CiqualTable.value("12.5")).isEqualByComparingTo("12.5");
        // "Haricot mungo, sec": no value for the sugars
        assertThat(TABLE.find("20530").orElseThrow().per100g(Nutrient.SUGARS)).isEmpty();
    }

    @Test
    void unknownCode() {
        assertThat(TABLE.find("0")).isEmpty();
        assertThat(TABLE.find(null)).isEmpty();
    }

    private static void assertValues(CiqualFood food, String... expected) {
        Nutrient[] nutrients = Nutrient.values();
        assertThat(expected).hasSameSizeAs(nutrients);
        for (int i = 0; i < nutrients.length; i++) {
            BigDecimal value = new BigDecimal(expected[i]);
            assertThat(food.per100g(nutrients[i])).as(nutrients[i].name())
                    .hasValueSatisfying(v -> assertThat(v).isEqualByComparingTo(value));
        }
    }
}
