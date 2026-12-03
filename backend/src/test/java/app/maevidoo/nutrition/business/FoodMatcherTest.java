package app.maevidoo.nutrition.business;

import static org.assertj.core.api.Assertions.assertThat;

import app.maevidoo.nutrition.data.CiqualFood;
import app.maevidoo.nutrition.data.CiqualTable;
import app.maevidoo.nutrition.data.NutritionFiles;
import org.junit.jupiter.api.Test;

/** AC-4: automatic match of an ingredient name — default list, then the food names, else none. */
class FoodMatcherTest {

    private static final FoodMatcher MATCHER = new FoodMatcher(new CiqualTable(), new NutritionFiles());

    private static String code(String name) {
        return MATCHER.match(name).map(CiqualFood::code).orElse(null);
    }

    @Test
    void eggsAreTheRawEgg() {
        assertThat(MATCHER.match("oeufs").map(CiqualFood::name)).hasValue("Oeuf cru");
        assertThat(code("Œufs")).isEqualTo("22000");
        assertThat(code("des œufs")).isEqualTo("22000");
    }

    @Test
    void defaultFoods() {
        assertThat(code("Farine")).isEqualTo("9436");
        assertThat(code("de la farine")).isEqualTo("9436");
        assertThat(code("Beurre")).isEqualTo("16400");
        assertThat(code("sucre")).isEqualTo("31016");
        assertThat(code("Huile d'olive")).isEqualTo("17270");
        assertThat(code("huile d’olive")).isEqualTo("17270");
        assertThat(code("Pommes de terre")).isEqualTo("4008");
        assertThat(code("lait")).isEqualTo("19033");
        assertThat(code("crème fraîche")).isEqualTo("19410");
        assertThat(code("Tomates (bien mûres)")).isEqualTo("20276");
    }

    @Test
    void otherwiseTheFoodWhoseNameStartsWithTheWordsPreferringRaw() {
        CiqualFood quinoa = MATCHER.match("quinoa").orElseThrow();
        assertThat(quinoa.name()).isEqualTo("Quinoa, cru"); // before "Quinoa, bouilli/cuit à l'eau, sans sel ajouté"
        assertThat(code("Quinoas")).isEqualTo("9340");
        assertThat(code("navets")).isEqualTo("20064"); // "Navet, pelé, cru" before the shorter "Navet, cuit"
        assertThat(code("Fèves")).isEqualTo("20517");  // "Fève à écosser, fraîche, crue" before "Fève, sèche"
    }

    @Test
    void thenTheShortestNameThenTheSmallestCode() {
        assertThat(MATCHER.match("bière").map(CiqualFood::name)).hasValue("Bière brune"); // shortest of 9, none raw
        assertThat(MATCHER.match("cidre").map(CiqualFood::name)).hasValue("Cidre brut"); // 5006 before "Cidre doux" 5007
        assertThat(MATCHER.match("Brie").map(CiqualFood::code)).hasValue("12021");      // "Brie de Meaux" before "Brie de Melun"
    }

    @Test
    void theWordsMustStartTheFoodName() {
        assertThat(MATCHER.match("cannelle en poudre")).isEmpty(); // the table says "Cannelle, poudre"
        assertThat(MATCHER.match("vinaigre de cidre").map(CiqualFood::code)).hasValue("11090");
    }

    @Test
    void noFood() {
        assertThat(MATCHER.match("zzz")).isEmpty();
        assertThat(MATCHER.match("(rien)")).isEmpty();
    }
}
