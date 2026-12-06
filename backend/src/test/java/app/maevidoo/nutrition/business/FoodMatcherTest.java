package app.maevidoo.nutrition.business;

import static org.assertj.core.api.Assertions.assertThat;

import app.maevidoo.nutrition.data.CiqualFood;
import app.maevidoo.nutrition.data.CiqualTable;
import app.maevidoo.nutrition.data.NutritionFiles;
import java.util.List;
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

    // R1: a liquid written by volume is the drink or the stock, not the dry product
    @Test
    void liquidsAreReadyToDrinkOrReconstituted() {
        assertThat(code("bouillon")).isEqualTo("25909");
        assertThat(code("Bouillon de volaille")).isEqualTo("25947");
        assertThat(code("bouillon de boeuf")).isEqualTo("25930");
        assertThat(code("bouillon de légumes")).isEqualTo("25948");
        assertThat(code("café")).isEqualTo("18004");
        assertThat(code("thé")).isEqualTo("18020");
        assertThat(MATCHER.match("cube de bouillon").map(CiqualFood::name)).hasValue("Bouillon de volaille, déshydraté");
    }

    // R2: common names never land on a prepared dish
    @Test
    void commonNamesAreNotPreparedDishes() {
        List<String> names = List.of("lasagnes", "nouilles", "confiture", "vin", "sirop", "spaghetti", "tagliatelles",
                "bouillon", "café", "thé", "pâtes", "riz", "farine", "lait", "crème", "beurre", "sucre", "oeufs",
                "jambon", "poulet", "saumon", "thon", "fromage râpé", "chocolat", "lardons", "tomates", "oignons",
                "carottes", "pommes de terre", "courgettes", "champignons", "lentilles", "semoule", "pain", "pâté");
        for (String name : names) {
            String food = MATCHER.match(name).map(CiqualFood::name).orElse("");
            assertThat(food).as(name).isNotBlank().doesNotContain("préemballé", "fait maison", "faite maison");
        }
        assertThat(code("vin")).isEqualTo("5210");          // not "Vin doux"
        assertThat(code("confiture")).isEqualTo("31006");   // not "Confiture de lait"
        assertThat(code("sirop")).isEqualTo("18017");       // not "Sirop d'agave" (no energy value)
        assertThat(code("lasagnes")).isEqualTo("9810");     // dry pasta
        assertThat(code("nouilles")).isEqualTo("9863");
    }

    // R3: pâté, pâte and pâtes fold alike; the accents tell them apart
    @Test
    void pateIsNotPasta() {
        assertThat(code("pâté")).isEqualTo("8211");
        assertThat(code("du pâté")).isEqualTo("8211");
        assertThat(code("Pâtes")).isEqualTo("9810");
        assertThat(MATCHER.match("pâte")).isEmpty();
        assertThat(MATCHER.match("pâte brisée").map(CiqualFood::name)).hasValueSatisfying(n -> assertThat(n).startsWith("Pâte brisée"));
    }

    // D2: the full name first, then without its brackets
    @Test
    void bracketsAreTriedFirstThenLeftOut() {
        assertThat(code("farine (T45)")).isEqualTo("9440");
        assertThat(code("Farine (bio)")).isEqualTo("9436");
        assertThat(code("lait (entier)")).isEqualTo("19016");
        assertThat(code("tomates (bien mûres)")).isEqualTo("20276");
    }

    @Test
    void noFood() {
        assertThat(MATCHER.match("zzz")).isEmpty();
        assertThat(MATCHER.match("(rien)")).isEmpty();
    }

    // nutrition/T04 AC-5: « 1 cube » of stock is the dehydrated stock, whatever its kind; another unit keeps the stock
    @Test
    void aCubeOfStockIsTheDehydratedStock() {
        assertThat(MATCHER.match("bouillon", "cube").map(CiqualFood::name)).hasValue("Bouillon de volaille, déshydraté");
        assertThat(MATCHER.match("Bouillon", "cubes").map(CiqualFood::code)).hasValue("11174");
        assertThat(MATCHER.match("bouillon de volaille", "cube").map(CiqualFood::code)).hasValue("11174");
        assertThat(MATCHER.match("bouillon de boeuf", "cube").map(CiqualFood::code)).hasValue("11001");
        assertThat(MATCHER.match("bouillon de légumes", "cube").map(CiqualFood::code)).hasValue("11041");
        assertThat(MATCHER.match("bouillon (facultatif)", "cube").map(CiqualFood::code)).hasValue("11174");
        assertThat(MATCHER.match("bouillon", "l").map(CiqualFood::code)).hasValue("25909");
        assertThat(MATCHER.match("bouillon", null).map(CiqualFood::code)).hasValue("25909");
        assertThat(MATCHER.match("sucre", "cube").map(CiqualFood::code)).hasValue("31016"); // no line: the default food
    }

    // nutrition/T04 AC-1, AC-2: a note is not part of the name; a name in brackets only matches no food
    @Test
    void notesAndNamesInBracketsOnly() {
        assertThat(code("beurre (pour le moule)")).isEqualTo("16400");
        assertThat(code("sel (facultatif)")).isEqualTo("11017");
        assertThat(code("farine (environ 200 g)")).isEqualTo("9436");
        assertThat(MATCHER.match("(facultatif)")).isEmpty();
        assertThat(MATCHER.match("(farine)")).isEmpty();
        assertThat(MATCHER.match("()")).isEmpty();
    }

    // nutrition/T04 AC-4: the default list alone, for the food search
    @Test
    void theDefaultFoodOfAName() {
        assertThat(MATCHER.byDefault("crème fraîche").map(CiqualFood::code)).hasValue("19410");
        assertThat(MATCHER.byDefault("Sucre semoule").map(CiqualFood::code)).hasValue("31016");
        assertThat(MATCHER.byDefault("pâte")).isEmpty(); // in the list without a food on purpose
        assertThat(MATCHER.byDefault("quinoa")).isEmpty(); // a prefix match is not a default food
    }
}
