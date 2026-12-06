package app.maevidoo.recipes.service;

import static app.maevidoo.recipes.service.RecipeApiTest.body;
import static app.maevidoo.recipes.service.RecipeApiTest.json;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** AC-6: inputs refused over HTTP — 400 in the error format, one message per field, nothing written. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RecipeInvalidInputTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @BeforeEach
    void emptyDatabase() {
        jdbc.update("delete from recipe");
    }

    private ResultActions create(String body) throws Exception {
        return mvc.perform(json(post("/api/recipes"), body));
    }

    private void nothingIsWritten() {
        assertThat(jdbc.queryForObject("select count(*) from recipe", Long.class)).isZero();
        assertThat(jdbc.queryForObject("select count(*) from recipe_ingredient", Long.class)).isZero();
    }

    @Test
    void severalFaultyFieldsOneMessageEach() throws Exception {
        String body = """
                {"title": "   ", "servings": 0,
                 "ingredients": [{"quantity": 0, "unit": "%s", "name": ""}, {"quantity": 1.0001, "name": "Sel"}],
                 "steps": []}
                """.formatted("u".repeat(21));
        create(body)
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.type").value("about:blank"))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.code").value("invalid_input"))
                .andExpect(jsonPath("$.title").value("Saisie invalide"))
                .andExpect(jsonPath("$.errors[*].field").value(containsInAnyOrder("title", "servings",
                        "ingredients[0].name", "ingredients[0].quantity", "ingredients[0].unit",
                        "ingredients[1].quantity", "steps", "category")))
                .andExpect(jsonPath("$.errors[*].code").value(containsInAnyOrder("required", "out_of_range",
                        "required", "out_of_range", "too_long", "too_many_decimals", "list_empty", "required")))
                .andExpect(jsonPath("$.errors[?(@.field == 'title')].message").value("Le titre est obligatoire."))
                .andExpect(jsonPath("$.errors[?(@.field == 'servings')].message")
                        .value("Le nombre de portions doit être compris entre 1 et 100."))
                .andExpect(jsonPath("$.errors[?(@.field == 'ingredients[0].name')].message")
                        .value("Le nom de l’ingrédient 1 est obligatoire."));
        nothingIsWritten();
    }

    @Test
    void maximumValuesAreAccepted() throws Exception {
        String body = """
                {"title": "%s", "servings": 100, "category": "drink",
                 "ingredients": [{"quantity": 1000000, "unit": "%s", "name": "%s"}, {"quantity": 0.001, "name": "b"}],
                 "steps": [{"text": "%s"}]}
                """.formatted("t".repeat(120), "u".repeat(20), "n".repeat(120), "e".repeat(2000));
        String response = create(body).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        assertThat(response).contains("\"quantity\":1000000,", "\"quantity\":0.001,");
        assertThat((String) JsonPath.read(response, "$.title")).hasSize(120);
    }

    @Test
    void messagesInFrenchWhateverTheLanguageRequested() throws Exception {
        String body = """
                {"title": "T", "servings": 4, "category": "main", "ingredients": [{"name": "a"}], "steps": [{"text": "%s"}]}
                """.formatted("e".repeat(2001));
        mvc.perform(json(post("/api/recipes"), body).header("Accept-Language", "en-US"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.title").value("Saisie invalide"))
                .andExpect(jsonPath("$.errors[0].field").value("steps[0].text"))
                .andExpect(jsonPath("$.errors[0].message")
                        .value("Le texte de l’étape 1 ne doit pas dépasser 2\u202F000 caractères."));
        nothingIsWritten();
    }

    /** Mend X1: a huge exponent is refused fast (400), never 500 nor minutes of computation. */
    @ParameterizedTest
    @ValueSource(strings = {"1e1000000000", "1e100000000", "-1e1000000000", "1e-1000000000"})
    @Timeout(10)
    void quantityWithHugeExponentRefusedWith400(String quantity) throws Exception {
        String body = body("\"Tarte\"", "4").replace("\"quantity\": 0.5", "\"quantity\": " + quantity);
        String code = quantity.equals("1e-1000000000") ? "too_many_decimals" : "out_of_range";
        create(body)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("ingredients[1].quantity"))
                .andExpect(jsonPath("$.errors[0].code").value(code));
        nothingIsWritten();

        String created = create(body("\"Tarte\"", "4")).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long id = ((Number) JsonPath.read(created, "$.id")).longValue();
        mvc.perform(json(put("/api/recipes/" + id), body.replaceFirst("\\{", "{\"version\": 0, ")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].code").value(code));
        mvc.perform(get("/api/recipes/" + id)).andExpect(content().json(created, JsonCompareMode.STRICT));
        jdbc.update("delete from recipe");
    }

    /** Mend X2: beyond 100 entries, one error for the list, not one per entry. */
    @Test
    void listTooLongGivesOneErrorOnly() throws Exception {
        String ingredients = String.join(",", java.util.Collections.nCopies(5000, "{\"name\": \"\"}"));
        String steps = String.join(",", java.util.Collections.nCopies(5000, "{\"text\": \"\"}"));
        create("{\"title\": \"T\", \"servings\": 4, \"category\": \"main\", \"ingredients\": [" + ingredients + "], \"steps\": [" + steps + "]}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[*].field").value(containsInAnyOrder("ingredients", "steps")))
                .andExpect(jsonPath("$.errors[*].code").value(containsInAnyOrder("list_too_long", "list_too_long")));
        nothingIsWritten();
    }

    @Test
    void titleOf121Refused() throws Exception {
        create(body("\"" + "t".repeat(121) + "\"", "4"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("title"))
                .andExpect(jsonPath("$.errors[0].code").value("too_long"))
                .andExpect(jsonPath("$.errors[0].message").value("Le titre ne doit pas dépasser 120 caractères."));
        nothingIsWritten();
    }

    @ParameterizedTest
    @ValueSource(strings = {"2.5", "\"4\"", "4.0", "true", "99999999999"})
    void nonIntegerServingsRefused(String servings) throws Exception {
        create(body("\"Tarte\"", servings))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("invalid_input"))
                .andExpect(jsonPath("$.errors[0].field").value("servings"))
                .andExpect(jsonPath("$.errors[0].code").value("format"))
                .andExpect(jsonPath("$.errors[0].message").value("Cette valeur n’a pas le bon format."));
        nothingIsWritten();
    }

    @Test
    void quantityAsTextRefusedWithItsIndex() throws Exception {
        create(body("\"Tarte\"", "4").replace("\"quantity\": 0.5", "\"quantity\": \"0.5\""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("ingredients[1].quantity"))
                .andExpect(jsonPath("$.errors[0].code").value("format"));
        nothingIsWritten();
    }

    @ParameterizedTest
    @ValueSource(strings = {"{\"title\": ", "not json", "", "null", "[1, 2]"})
    void jsonUnreadable(String body) throws Exception {
        create(body)
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("unreadable_request"))
                .andExpect(jsonPath("$.title").value("Requête illisible"))
                .andExpect(jsonPath("$.errors").doesNotExist());
        nothingIsWritten();
    }

    @Test
    void missingVersionOfAPutRefusedAndNothingChanges() throws Exception {
        String created = create(body("\"Tarte\"", "4")).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long id = ((Number) JsonPath.read(created, "$.id")).longValue();
        mvc.perform(json(put("/api/recipes/" + id), body("\"Other\"", "5")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("invalid_input"))
                .andExpect(jsonPath("$.errors[0].field").value("version"))
                .andExpect(jsonPath("$.errors[0].code").value("required"));
        mvc.perform(json(put("/api/recipes/" + id), body("\"Other\"", "5").replaceFirst("\\{", "{\"version\": 0.5, ")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("version"))
                .andExpect(jsonPath("$.errors[0].code").value("format"));
        mvc.perform(json(put("/api/recipes/" + id), "{\"version\": 0, \"title\": \"\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/recipes/" + id)).andExpect(content().json(created, JsonCompareMode.STRICT));
    }

    /** recipes/T05 AC-5 (C-9): a tag of 30 characters whose folded key overflows its column → 400 on it, never 500. */
    @Test
    void aTagFoldedLongerThanItsColumnIs400OnItNever500() throws Exception {
        String hangul = "각".repeat(30);
        create(body("\"Tarte\"", "4").replaceFirst("\\{", "{\"tags\": [\"ok\", \"" + hangul + "\"], "))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("invalid_input"))
                .andExpect(jsonPath("$.errors[0].field").value("tags[1]"))
                .andExpect(jsonPath("$.errors[0].code").value("too_long"));
        nothingIsWritten();
        // 20 syllables fold to 60 letters: the column's length, accepted
        create(body("\"Tarte\"", "4").replaceFirst("\\{", "{\"tags\": [\"" + "각".repeat(20) + "\"], "))
                .andExpect(status().isCreated());
    }

    /** recipes/T05 AC-7 (C-30 of nutrition): a name or a unit with a control character → 400 format, as nutrition does. */
    @ParameterizedTest
    @ValueSource(strings = {"sel\\u0007", "\\u0000poivre", "thym\\u007f", "a\\ud800b"})
    void aNameOrAUnitWithAControlCharacterIsRefused(String text) throws Exception {
        String body = """
                {"title": "T", "servings": 4, "category": "main",
                 "ingredients": [{"name": "%s"}, {"unit": "%s", "name": "sel"}], "steps": [{"text": "Saler"}]}
                """.formatted(text, text);
        create(body)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[*].field").value(containsInAnyOrder("ingredients[0].name", "ingredients[1].unit")))
                .andExpect(jsonPath("$.errors[*].code").value(containsInAnyOrder("format", "format")))
                .andExpect(jsonPath("$.errors[?(@.field == 'ingredients[0].name')].message")
                        .value("Le nom de l’ingrédient 1 contient un caractère invalide."));
        nothingIsWritten();
    }

    @Test
    void spacesInsideANameAreNotControlCharacters() throws Exception {
        String body = """
                {"title": "T", "servings": 4, "category": "main",
                 "ingredients": [{"name": "sel\\tfin", "unit": "c.\\u00a0à\\u00a0s."}], "steps": [{"text": "Saler"}]}
                """;
        create(body).andExpect(status().isCreated());
    }
}
