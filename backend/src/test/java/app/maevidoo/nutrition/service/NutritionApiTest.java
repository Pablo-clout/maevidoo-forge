package app.maevidoo.nutrition.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.nullValue;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** AC-2, AC-5, AC-6: the routes of {@code docs/api-nutrition.md}. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class NutritionApiTest {

    private static final String CSV = "/nutrition/ciqual-2025.csv";
    private static final String[] NUTRIENTS = {"energyKcal", "protein", "carbohydrates", "sugars", "fat",
            "saturatedFat", "fibre", "salt"};
    /** The cake of AC-2, for 4 servings. */
    private static final String CAKE = """
            {"servings": 4, "ingredients": [
              {"quantity": 250, "unit": "g", "name": "farine"},
              {"quantity": 100, "unit": "g", "name": "Sucre"},
              {"quantity": 2, "unit": null, "name": "oeufs"},
              {"quantity": 1, "unit": "pincée", "name": "sel"},
              {"quantity": 1, "unit": "c. à soupe", "name": "huile d'olive"},
              {"quantity": 1, "unit": "bouquet", "name": "persil"}]}
            """;

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @BeforeEach
    void noChoice() {
        jdbc.update("delete from nutrition_ingredient_choice");
    }

    static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder request, String body) {
        return request.contentType(MediaType.APPLICATION_JSON).content(body);
    }

    private ResultActions composition(String body) throws Exception {
        return mvc.perform(json(post("/api/nutrition/composition"), body));
    }

    // AC-2
    @Test
    void compositionOfACake() throws Exception {
        // food code and grams counted for each line (units.csv, pieces.csv): the expected values come from the CSV
        String[][] counted = {{"9436", "250"}, {"31016", "100"}, {"22000", "100"}, {"11017", "0.5"}, {"17270", "15"},
                {"11014", "40"}};
        String body = composition(CAKE)
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.servings").value(4))
                .andExpect(jsonPath("$.ingredients[*].name").value(contains("farine", "Sucre", "oeufs", "sel",
                        "huile d'olive", "persil")))
                .andExpect(jsonPath("$.ingredients[*].food.code").value(contains("9436", "31016", "22000", "11017",
                        "17270", "11014")))
                .andExpect(jsonPath("$.ingredients[2].food.name").value("Oeuf cru"))
                .andExpect(jsonPath("$.ingredients[*].matchedBy").value(everyItem(is("automatic"))))
                .andExpect(jsonPath("$.ingredients[*].weight").value(contains("exact", "exact", "estimated", "estimated",
                        "estimated", "estimated")))
                .andExpect(jsonPath("$.ingredients[*].grams").value(contains(250, 100, 100, 1, 15, 40)))
                .andExpect(jsonPath("$.estimated").value(true))
                .andExpect(jsonPath("$.uncounted").value(0))
                .andReturn().getResponse().getContentAsString();

        for (int n = 0; n < NUTRIENTS.length; n++) {
            BigDecimal total = BigDecimal.ZERO;
            boolean complete = true;
            for (String[] line : counted) {
                String value = csvValue(line[0], n);
                if (value.equals("-")) {
                    complete = false;
                } else if (!value.equals("traces") && !value.startsWith("<")) {
                    total = total.add(new BigDecimal(value).multiply(new BigDecimal(line[1])).divide(BigDecimal.valueOf(100)));
                }
            }
            int scale = n == 0 ? 0 : 1;
            String nutrient = NUTRIENTS[n];
            assertThat(new BigDecimal(JsonPath.read(body, "$.total." + nutrient + ".value").toString()))
                    .as("total " + nutrient).isEqualByComparingTo(total.setScale(scale, RoundingMode.HALF_UP));
            assertThat(new BigDecimal(JsonPath.read(body, "$.perServing." + nutrient + ".value").toString()))
                    .as("per serving " + nutrient)
                    .isEqualByComparingTo(total.divide(BigDecimal.valueOf(4), scale, RoundingMode.HALF_UP));
            assertThat((Boolean) JsonPath.read(body, "$.total." + nutrient + ".complete")).as(nutrient).isEqualTo(complete);
            assertThat((Boolean) JsonPath.read(body, "$.perServing." + nutrient + ".complete")).isEqualTo(complete);
            assertThat((Boolean) JsonPath.read(body, "$.total." + nutrient + ".known")).as(nutrient).isTrue();
        }
        // by hand, kcal per 100 g × grams / 100: 350 × 2.5 + 399 + 140 + 0 × 0.005 + 899 × 0.15 + 42.5 × 0.4 = 1565.85
        assertThat(((Number) JsonPath.read(body, "$.total.energyKcal.value")).intValue()).isEqualTo(1566);
        assertThat(((Number) JsonPath.read(body, "$.perServing.energyKcal.value")).intValue()).isEqualTo(391);
    }

    @Test
    void linesNotCounted() throws Exception {
        composition("""
                {"servings": 2, "ingredients": [
                  {"quantity": 100, "unit": "g", "name": "zzz"},
                  {"quantity": null, "unit": null, "name": "Sel"},
                  {"quantity": 1, "unit": "barquette", "name": "tomates"},
                  {"quantity": 1, "unit": null, "name": "farine"},
                  {"quantity": 200, "unit": "", "name": "  sucre  "}]}
                """)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ingredients[0].food").value(nullValue()))
                .andExpect(jsonPath("$.ingredients[0].matchedBy").value("none"))
                .andExpect(jsonPath("$.ingredients[0].grams").value(nullValue()))
                .andExpect(jsonPath("$.ingredients[0].weight").value("exact"))
                .andExpect(jsonPath("$.ingredients[1].weight").value("unknown"))
                .andExpect(jsonPath("$.ingredients[2].weight").value("unknown"))
                .andExpect(jsonPath("$.ingredients[3].weight").value("unknown")) // no piece weight for flour
                .andExpect(jsonPath("$.ingredients[4].name").value("  sucre  "))
                .andExpect(jsonPath("$.ingredients[4].weight").value("unknown")) // an empty unit is no unit: pieces
                .andExpect(jsonPath("$.uncounted").value(5))
                .andExpect(jsonPath("$.estimated").value(false))
                .andExpect(jsonPath("$.total.energyKcal.value").value(0))
                .andExpect(jsonPath("$.total.energyKcal.complete").value(true))
                // nutrition/T04 mend N2: no counted ingredient at all → every value is unknown, not 0
                .andExpect(jsonPath("$.total.energyKcal.known").value(false))
                .andExpect(jsonPath("$.perServing.salt.known").value(false))
                .andExpect(jsonPath("$.perServing.salt.value").value(0.0));
    }

    // nutrition/T04 mend N2: a value is known as soon as one counted food has it, even when it is 0
    @Test
    void aValueIsKnownWhenACountedFoodHasIt() throws Exception {
        composition("{\"servings\": 1, \"ingredients\": [{\"quantity\": 1, \"unit\": \"g\", \"name\": \"sel\"}]}")
                .andExpect(jsonPath("$.total.energyKcal.value").value(0))
                .andExpect(jsonPath("$.total.energyKcal.known").value(true))
                .andExpect(jsonPath("$.total.energyKcal.complete").value(true));
    }

    @Test
    void aMissingValueMakesTheNutrientIncomplete() throws Exception {
        // "Haricot mungo, sec" (20530) has no value for the sugars
        mvc.perform(json(put("/api/nutrition/choices"), "{\"ingredient\": \"mungo\", \"foodCode\": \"20530\"}"))
                .andExpect(status().isOk());
        composition("{\"servings\": 1, \"ingredients\": [{\"quantity\": 100, \"unit\": \"g\", \"name\": \"Mungo\"}]}")
                .andExpect(jsonPath("$.total.sugars.value").value(0.0))
                .andExpect(jsonPath("$.total.sugars.complete").value(false))
                .andExpect(jsonPath("$.total.sugars.known").value(false))
                .andExpect(jsonPath("$.total.energyKcal.value").value(343))
                .andExpect(jsonPath("$.total.energyKcal.complete").value(true))
                .andExpect(jsonPath("$.total.energyKcal.known").value(true));
        // beside a food that has a value for the sugars: known, still incomplete
        composition("{\"servings\": 1, \"ingredients\": [{\"quantity\": 100, \"unit\": \"g\", \"name\": \"Mungo\"},"
                + " {\"quantity\": 10, \"unit\": \"g\", \"name\": \"sucre\"}]}")
                .andExpect(jsonPath("$.total.sugars.complete").value(false))
                .andExpect(jsonPath("$.total.sugars.known").value(true));
    }

    // AC-5
    @Test
    void aChoiceIsKeptForEveryRecipeUntilForgotten() throws Exception {
        mvc.perform(json(put("/api/nutrition/choices"), "{\"ingredient\": \"  Œufs \", \"foodCode\": \"22060\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ingredient").value("Œufs"))
                .andExpect(jsonPath("$.food.code").value("22060"))
                .andExpect(jsonPath("$.food.name").value("Oeuf de cane, cru"));

        String eggs = "{\"servings\": 1, \"ingredients\": [{\"quantity\": 2, \"unit\": null, \"name\": \"oeufs\"}]}";
        composition(eggs)
                .andExpect(jsonPath("$.ingredients[0].food.code").value("22060"))
                .andExpect(jsonPath("$.ingredients[0].matchedBy").value("chosen"))
                // D3: no piece weight for a duck egg → the piece weight of the automatic match (Oeuf cru, 50 g)
                .andExpect(jsonPath("$.ingredients[0].weight").value("estimated"))
                .andExpect(jsonPath("$.ingredients[0].grams").value(100));
        // D1: one key for « d'oeuf » and « oeufs »; « Oeuf (bio) » is a variant with its own key (nutrition/T03)
        composition("{\"servings\": 1, \"ingredients\": [{\"quantity\": 1, \"unit\": null, \"name\": \"d'oeuf\"},"
                + " {\"quantity\": 1, \"unit\": null, \"name\": \"Oeuf (bio)\"}]}")
                .andExpect(jsonPath("$.ingredients[*].matchedBy").value(contains("chosen", "automatic")));

        // a second choice replaces the first
        mvc.perform(json(put("/api/nutrition/choices"), "{\"ingredient\": \"oeufs\", \"foodCode\": \"22001\"}"))
                .andExpect(status().isOk());
        composition(eggs).andExpect(jsonPath("$.ingredients[0].food.code").value("22001"))
                .andExpect(jsonPath("$.ingredients[0].grams").value(60));
        assertThat(jdbc.queryForObject("select count(*) from nutrition_ingredient_choice", Long.class)).isOne();

        mvc.perform(delete("/api/nutrition/choices").param("ingredient", "ŒUFS")).andExpect(status().isNoContent());
        composition(eggs)
                .andExpect(jsonPath("$.ingredients[0].food.code").value("22000"))
                .andExpect(jsonPath("$.ingredients[0].matchedBy").value("automatic"));
        // nothing to forget: 204 too
        mvc.perform(delete("/api/nutrition/choices").param("ingredient", "oeufs")).andExpect(status().isNoContent());
    }

    /** The flours of nutrition/T03: two variants in brackets and the plain name, in one recipe. */
    private static final String FLOURS = """
            {"servings": 1, "ingredients": [
              {"quantity": 100, "unit": "g", "name": "farine (T110)"},
              {"quantity": 100, "unit": "g", "name": "Farines (t110)"},
              {"quantity": 100, "unit": "g", "name": "la farine (T110)"},
              {"quantity": 100, "unit": "g", "name": "farine (T45)"},
              {"quantity": 100, "unit": "g", "name": "farine"},
              {"quantity": 100, "unit": "g", "name": "Farines"},
              {"quantity": 100, "unit": "g", "name": "de la farine"}]}
            """;

    // nutrition/T03 AC-3: no choice → the automatic match of each name, as before
    @Test
    void withoutAChoiceEachFlourKeepsItsAutomaticMatch() throws Exception {
        composition(FLOURS)
                .andExpect(jsonPath("$.ingredients[*].matchedBy").value(everyItem(is("automatic"))))
                .andExpect(jsonPath("$.ingredients[3].food.code").value("9440"))
                .andExpect(jsonPath("$.ingredients[4].food.code").value("9436"));
    }

    // nutrition/T03 AC-1: a choice for « farine (T110) » holds for its spellings only, not for « farine (T45) » nor « farine »
    @Test
    void aChoiceForAVariantHoldsForThatVariantOnly() throws Exception {
        mvc.perform(json(put("/api/nutrition/choices"), "{\"ingredient\": \"farine (T110)\", \"foodCode\": \"9410\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ingredient").value("farine (T110)"));
        composition(FLOURS)
                .andExpect(jsonPath("$.ingredients[*].matchedBy").value(contains("chosen", "chosen", "chosen",
                        "automatic", "automatic", "automatic", "automatic")))
                .andExpect(jsonPath("$.ingredients[*].food.code").value(contains("9410", "9410", "9410", "9440", "9436",
                        "9436", "9436")));
        assertThat(jdbc.queryForList("select ingredient_key from nutrition_ingredient_choice", String.class))
                .containsExactly("farine t110");

        // forgetting it by another spelling of the same variant
        mvc.perform(delete("/api/nutrition/choices").param("ingredient", "Farines (t110)")).andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("select count(*) from nutrition_ingredient_choice", Long.class)).isZero();
    }

    // nutrition/T03 AC-2: a choice for « farine » holds for its spellings, not for « farine (T45) » nor « farine (T110) »
    @Test
    void aChoiceForThePlainNameLeavesTheVariants() throws Exception {
        mvc.perform(json(put("/api/nutrition/choices"), "{\"ingredient\": \"farine\", \"foodCode\": \"9410\"}"))
                .andExpect(status().isOk());
        composition(FLOURS)
                .andExpect(jsonPath("$.ingredients[*].matchedBy").value(contains("automatic", "automatic", "automatic",
                        "automatic", "chosen", "chosen", "chosen")))
                .andExpect(jsonPath("$.ingredients[*].food.code").value(contains("9436", "9436", "9436", "9440", "9410",
                        "9410", "9410")));
    }

    // nutrition/T03 AC-6: a key stored before the change (brackets dropped) is read as the key of the plain name
    @Test
    void aKeyStoredBeforeTheChangeHoldsForThePlainName() throws Exception {
        // what « PUT farine (T110) » stored before nutrition/T03
        jdbc.update("insert into nutrition_ingredient_choice (ingredient_key, food_code) values (?, ?)", "farine", "9410");
        composition(FLOURS)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ingredients[*].matchedBy").value(contains("automatic", "automatic", "automatic",
                        "automatic", "chosen", "chosen", "chosen")))
                .andExpect(jsonPath("$.ingredients[4].food.code").value("9410"));
        // and it is replaced, then forgotten, by the plain name
        mvc.perform(json(put("/api/nutrition/choices"), "{\"ingredient\": \"Farines\", \"foodCode\": \"9436\"}"))
                .andExpect(status().isOk());
        assertThat(jdbc.queryForList("select food_code from nutrition_ingredient_choice", String.class)).containsExactly("9436");
        mvc.perform(delete("/api/nutrition/choices").param("ingredient", "farine")).andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("select count(*) from nutrition_ingredient_choice", Long.class)).isZero();
    }

    @Test
    void choiceErrors() throws Exception {
        mvc.perform(json(put("/api/nutrition/choices"), "{\"ingredient\": \"oeufs\", \"foodCode\": \"99999999\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("invalid_input"))
                .andExpect(jsonPath("$.errors[0].field").value("foodCode"))
                .andExpect(jsonPath("$.errors[0].code").value("format"))
                .andExpect(jsonPath("$.errors[0].message").value("Cet aliment n’existe pas dans la table Ciqual."));
        mvc.perform(json(put("/api/nutrition/choices"), "{\"ingredient\": \"  \", \"foodCode\": null}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[*].field").value(contains("ingredient", "foodCode")))
                .andExpect(jsonPath("$.errors[*].code").value(contains("required", "format")));
        mvc.perform(json(put("/api/nutrition/choices"),
                        "{\"ingredient\": \"" + "a".repeat(121) + "\", \"foodCode\": \"9436\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].code").value("too_long"));
        mvc.perform(delete("/api/nutrition/choices"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("ingredient"))
                .andExpect(jsonPath("$.errors[0].code").value("required"));
        assertThat(jdbc.queryForObject("select count(*) from nutrition_ingredient_choice", Long.class)).isZero();
    }

    // R5: a valid 120-character name whose fold outgrows the key column → 400, not 500
    @Test
    void aKeyLongerThanTheColumnIsTooLong() throws Exception {
        String hangul = "각".repeat(120); // 360 characters under NFD
        mvc.perform(json(put("/api/nutrition/choices"), "{\"ingredient\": \"" + hangul + "\", \"foodCode\": \"9436\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("ingredient"))
                .andExpect(jsonPath("$.errors[0].code").value("too_long"));
        mvc.perform(delete("/api/nutrition/choices").param("ingredient", hangul))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].code").value("too_long"));
    }

    // R6: a name or a search made of combining marks only has no key → 400 required, not 500 nor key ""
    @Test
    void marksOnlyAreRequired() throws Exception {
        mvc.perform(get("/api/nutrition/foods").param("q", "\u0301\u0301"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("q"))
                .andExpect(jsonPath("$.errors[0].code").value("required"));
        mvc.perform(json(put("/api/nutrition/choices"), "{\"ingredient\": \"\u0301\", \"foodCode\": \"9436\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("ingredient"))
                .andExpect(jsonPath("$.errors[0].code").value("required"));
        assertThat(jdbc.queryForObject("select count(*) from nutrition_ingredient_choice", Long.class)).isZero();
    }

    // R11: control characters and lone surrogates → format
    @Test
    void controlCharactersAndLoneSurrogatesAreRefused() throws Exception {
        mvc.perform(json(put("/api/nutrition/choices"), "{\"ingredient\": \"oeuf\\u0000\", \"foodCode\": \"9436\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("ingredient"))
                .andExpect(jsonPath("$.errors[0].code").value("format"));
        composition("{\"servings\": 1, \"ingredients\": [{\"quantity\": 1, \"unit\": \"g\\ud800\", \"name\": \"sel\\u0007\"}]}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[*].field").value(contains("ingredients[0].name", "ingredients[0].unit")))
                .andExpect(jsonPath("$.errors[*].code").value(contains("format", "format")));
        mvc.perform(get("/api/nutrition/foods").param("q", "riz\u0000"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].code").value("format"));
        // an emoji (a surrogate pair) and an inner tab are text
        composition("{\"servings\": 1, \"ingredients\": [{\"quantity\": 1, \"unit\": \"g\", \"name\": \"sel 🧂\\tfin\"}]}")
                .andExpect(status().isOk());
    }

    // R10: first choices of one new name at the same instant all succeed, one row kept
    @Test
    void simultaneousFirstChoicesOfOneName() throws Exception {
        int requests = 8;
        ExecutorService pool = Executors.newFixedThreadPool(requests);
        try {
            CountDownLatch start = new CountDownLatch(1);
            List<Future<Integer>> statuses = new ArrayList<>();
            for (int i = 0; i < requests; i++) {
                statuses.add(pool.submit(() -> {
                    start.await();
                    return mvc.perform(json(put("/api/nutrition/choices"),
                            "{\"ingredient\": \"courge\", \"foodCode\": \"20020\"}")).andReturn().getResponse().getStatus();
                }));
            }
            start.countDown();
            for (Future<Integer> status : statuses) {
                assertThat(status.get(30, TimeUnit.SECONDS)).isEqualTo(200);
            }
        } finally {
            pool.shutdownNow();
        }
        assertThat(jdbc.queryForObject("select count(*) from nutrition_ingredient_choice", Long.class)).isOne();
    }

    @Test
    void theLongestNameIsAKey() throws Exception {
        String name = "œ".repeat(120); // 240 characters once folded
        mvc.perform(json(put("/api/nutrition/choices"), "{\"ingredient\": \"" + name + "\", \"foodCode\": \"9436\"}"))
                .andExpect(status().isOk());
        composition("{\"servings\": 1, \"ingredients\": [{\"quantity\": 1, \"unit\": \"kg\", \"name\": \"" + name + "\"}]}")
                .andExpect(jsonPath("$.ingredients[0].matchedBy").value("chosen"))
                .andExpect(jsonPath("$.ingredients[0].grams").value(1000));
    }

    // AC-6
    @Test
    void foodSearch() throws Exception {
        mvc.perform(get("/api/nutrition/foods").param("q", "QUINOA"))
                .andExpect(status().isOk())
                // the names starting with "quinoa" first, the shorter first; then the salad that holds the word
                .andExpect(jsonPath("$.items[*].code").value(contains("9340", "9341", "25629")))
                .andExpect(jsonPath("$.items[0].name").value("Quinoa, cru"))
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(20))
                .andExpect(jsonPath("$.totalItems").value(3))
                .andExpect(jsonPath("$.totalPages").value(1));
        // every word, accents ignored; names starting with the first word first, then shorter, then by code
        mvc.perform(get("/api/nutrition/foods").param("q", "chocolat LAIT"))
                .andExpect(jsonPath("$.totalItems").value(20))
                // "Barre chocolat au lait avec nougat" is shorter than 31084 but does not start with "chocolat"
                .andExpect(jsonPath("$.items[0].code").value("31004"))
                .andExpect(jsonPath("$.items[1].code").value("31084"));
        mvc.perform(get("/api/nutrition/foods").param("q", "lait chocolat"))
                .andExpect(jsonPath("$.items[0].name").value("Chocolat au lait, tablette"))
                .andExpect(jsonPath("$.items[1].name").value("Barre chocolat au lait avec nougat"));
        mvc.perform(get("/api/nutrition/foods").param("q", "oeuf cru"))
                .andExpect(jsonPath("$.items[0].name").value("Oeuf cru"));
        // R4: the words rule of the key — plural, ligature, articles and brackets
        mvc.perform(get("/api/nutrition/foods").param("q", "œufs"))
                .andExpect(jsonPath("$.items[*].code").value(org.hamcrest.Matchers.hasItem("22000")));
        mvc.perform(get("/api/nutrition/foods").param("q", "des oeufs crus"))
                .andExpect(jsonPath("$.items[0].code").value("22000"));
        mvc.perform(get("/api/nutrition/foods").param("q", "farine (T45)"))
                .andExpect(jsonPath("$.items[0].name").value(startsWith("Farine")));
        mvc.perform(get("/api/nutrition/foods").param("q", "crème").param("size", "3").param("page", "1"))
                .andExpect(jsonPath("$.items", hasSize(3)))
                .andExpect(jsonPath("$.page").value(1))
                .andExpect(jsonPath("$.items[*].name").value(everyItem(startsWith("Crème"))));
        mvc.perform(get("/api/nutrition/foods").param("q", "zzz").param("page", "4"))
                .andExpect(jsonPath("$.items", hasSize(0)))
                .andExpect(jsonPath("$.totalItems").value(0))
                .andExpect(jsonPath("$.totalPages").value(0));
    }

    @Test
    void foodSearchOrder() throws Exception {
        String body = mvc.perform(get("/api/nutrition/foods").param("q", "lait").param("size", "100"))
                .andReturn().getResponse().getContentAsString();
        List<String> names = JsonPath.read(body, "$.items[*].name");
        List<String> starting = names.stream().filter(n -> n.toLowerCase().startsWith("lait")).toList();
        assertThat(names.subList(0, starting.size())).isEqualTo(starting);
        for (int i = 1; i < starting.size(); i++) {
            assertThat(starting.get(i).length()).isGreaterThanOrEqualTo(starting.get(i - 1).length());
        }
    }

    @Test
    void foodSearchErrors() throws Exception {
        mvc.perform(get("/api/nutrition/foods"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("q"))
                .andExpect(jsonPath("$.errors[0].code").value("required"));
        mvc.perform(get("/api/nutrition/foods").param("q", "   ").param("size", "0"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[*].field").value(contains("q", "size")))
                .andExpect(jsonPath("$.errors[*].code").value(contains("required", "out_of_range")));
        mvc.perform(get("/api/nutrition/foods").param("q", "a".repeat(101)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].code").value("too_long"));
        mvc.perform(get("/api/nutrition/foods").param("q", "a".repeat(100))).andExpect(status().isOk());
        mvc.perform(get("/api/nutrition/foods").param("q", "riz").param("page", "abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("page"))
                .andExpect(jsonPath("$.errors[0].code").value("format"));
    }

    // nutrition/T04 AC-1: a note in brackets is not part of the choice key; a variant still is
    @Test
    void aNoteInBracketsSharesTheChoiceOfThePlainName() throws Exception {
        mvc.perform(json(put("/api/nutrition/choices"), "{\"ingredient\": \"beurre (pour le moule)\", \"foodCode\": \"16402\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ingredient").value("beurre (pour le moule)"));
        assertThat(jdbc.queryForList("select ingredient_key from nutrition_ingredient_choice", String.class))
                .containsExactly("beurre");
        composition("""
                {"servings": 1, "ingredients": [
                  {"quantity": 10, "unit": "g", "name": "beurre"},
                  {"quantity": 10, "unit": "g", "name": "Beurre (environ 10 g)"},
                  {"quantity": 10, "unit": "g", "name": "beurre (facultatif)"},
                  {"quantity": 10, "unit": "g", "name": "beurre (doux)"}]}
                """)
                .andExpect(jsonPath("$.ingredients[*].matchedBy").value(contains("chosen", "chosen", "chosen", "automatic")))
                .andExpect(jsonPath("$.ingredients[*].food.code").value(contains("16402", "16402", "16402", "16400")));
        mvc.perform(delete("/api/nutrition/choices").param("ingredient", "beurre (selon le moule)"))
                .andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("select count(*) from nutrition_ingredient_choice", Long.class)).isZero();
    }

    // nutrition/T04 AC-2: a name that is only a bracket is an empty name everywhere
    @Test
    void aNameInBracketsOnlyIsEmptyEverywhere() throws Exception {
        for (String name : List.of("(facultatif)", "()", "(T45)")) {
            mvc.perform(json(put("/api/nutrition/choices"), "{\"ingredient\": \"" + name + "\", \"foodCode\": \"9436\"}"))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.errors[0].field").value("ingredient"))
                    .andExpect(jsonPath("$.errors[0].code").value("required"));
            mvc.perform(delete("/api/nutrition/choices").param("ingredient", name))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.errors[0].code").value("required"));
            mvc.perform(get("/api/nutrition/foods").param("q", name))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.errors[0].field").value("q"))
                    .andExpect(jsonPath("$.errors[0].code").value("required"));
        }
        composition("{\"servings\": 1, \"ingredients\": [{\"quantity\": 10, \"unit\": \"g\", \"name\": \"(facultatif)\"},"
                + " {\"quantity\": 10, \"unit\": \"g\", \"name\": \"(farine)\"}]}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ingredients[*].food").value(contains(nullValue(), nullValue())))
                .andExpect(jsonPath("$.ingredients[*].matchedBy").value(contains("none", "none")))
                .andExpect(jsonPath("$.uncounted").value(2));
        assertThat(jdbc.queryForObject("select count(*) from nutrition_ingredient_choice", Long.class)).isZero();
    }

    // nutrition/T04 AC-4: the words find nothing, the name has a default food → that food is offered
    @Test
    void foodSearchOffersTheDefaultFoodWhenTheWordsFindNothing() throws Exception {
        mvc.perform(get("/api/nutrition/foods").param("q", "crème fraîche"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[*].code").value(contains("19410")))
                .andExpect(jsonPath("$.items[0].name").value("Crème 30% MG, épaisse, rayon frais"))
                .andExpect(jsonPath("$.totalItems").value(1))
                .andExpect(jsonPath("$.totalPages").value(1));
        mvc.perform(get("/api/nutrition/foods").param("q", "Sucre semoule"))
                .andExpect(jsonPath("$.items[*].code").value(contains("31016")));
        mvc.perform(get("/api/nutrition/foods").param("q", "sucre semoule").param("page", "1"))
                .andExpect(jsonPath("$.items", hasSize(0)))
                .andExpect(jsonPath("$.totalItems").value(1));
        // the words find foods: those, as before; no default food: nothing
        mvc.perform(get("/api/nutrition/foods").param("q", "sucre"))
                .andExpect(jsonPath("$.totalItems").value(org.hamcrest.Matchers.greaterThan(1)));
        mvc.perform(get("/api/nutrition/foods").param("q", "pâte feuilletée maison zzz"))
                .andExpect(jsonPath("$.totalItems").value(0));
    }

    // nutrition/T04 AC-5: « 1 cube » of stock counts one dehydrated stock cube (10 g, units.csv)
    @Test
    void aCubeOfStockCountsTheDehydratedStock() throws Exception {
        composition("""
                {"servings": 1, "ingredients": [
                  {"quantity": 1, "unit": "cube", "name": "bouillon"},
                  {"quantity": 2, "unit": "cubes", "name": "bouillon de boeuf"},
                  {"quantity": 1, "unit": "l", "name": "bouillon"}]}
                """)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ingredients[*].food.code").value(contains("11174", "11001", "25909")))
                .andExpect(jsonPath("$.ingredients[*].matchedBy").value(everyItem(is("automatic"))))
                .andExpect(jsonPath("$.ingredients[*].grams").value(contains(10, 20, 1000)))
                .andExpect(jsonPath("$.ingredients[0].weight").value("estimated"))
                // salt: 10 g × 56.4 + 20 g × 33 + 1000 g × 0.82, per 100 g = 5.64 + 6.6 + 8.2
                .andExpect(jsonPath("$.total.salt.value").value(20.4));
        // the cook's choice for the name still wins
        mvc.perform(json(put("/api/nutrition/choices"), "{\"ingredient\": \"bouillon\", \"foodCode\": \"25970\"}"))
                .andExpect(status().isOk());
        composition("{\"servings\": 1, \"ingredients\": [{\"quantity\": 1, \"unit\": \"cube\", \"name\": \"bouillon\"}]}")
                .andExpect(jsonPath("$.ingredients[0].food.code").value("25970"))
                .andExpect(jsonPath("$.ingredients[0].matchedBy").value("chosen"));
    }

    /** The value of nutrient {@code n} of food {@code code}, read from the CSV without the application code. */
    private static String csvValue(String code, int n) throws IOException {
        try (InputStream stream = NutritionApiTest.class.getResourceAsStream(CSV)) {
            String text = new String(stream.readAllBytes(), StandardCharsets.UTF_8);
            String line = text.lines().filter(l -> l.startsWith(code + ",")).findFirst().orElseThrow();
            List<String> fields = new ArrayList<>();
            Matcher m = Pattern.compile("(\"(?:[^\"]|\"\")*\"|[^,]*)(?:,|$)").matcher(line);
            while (fields.size() < 10 && m.find()) {
                fields.add(m.group(1));
            }
            return fields.get(2 + n);
        }
    }
}
