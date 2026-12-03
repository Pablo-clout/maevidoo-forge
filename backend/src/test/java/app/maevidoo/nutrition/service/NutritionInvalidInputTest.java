package app.maevidoo.nutrition.service;

import static app.maevidoo.nutrition.service.NutritionApiTest.json;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Collections;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/** AC-7: refused composition inputs — 400 {@code invalid_input}, the fields and codes of the contract. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class NutritionInvalidInputTest {

    private static final String LINE = "{\"quantity\": 1, \"unit\": \"g\", \"name\": \"sel\"}";

    @Autowired
    MockMvc mvc;

    @ParameterizedTest(name = "{0}")
    @CsvSource(delimiter = '|', value = {
            "servings missing      | {\"ingredients\": [LINE]}                                                    | servings              | required",
            "servings 0            | {\"servings\": 0, \"ingredients\": [LINE]}                                   | servings              | out_of_range",
            "servings 101          | {\"servings\": 101, \"ingredients\": [LINE]}                                 | servings              | out_of_range",
            "servings 2.5          | {\"servings\": 2.5, \"ingredients\": [LINE]}                                 | servings              | format",
            "no ingredients        | {\"servings\": 1}                                                            | ingredients           | list_empty",
            "empty ingredients     | {\"servings\": 1, \"ingredients\": []}                                       | ingredients           | list_empty",
            "name blank            | {\"servings\": 1, \"ingredients\": [{\"quantity\": 1, \"name\": \"  \"}]}     | ingredients[0].name     | required",
            "null line             | {\"servings\": 1, \"ingredients\": [LINE, null]}                             | ingredients[1].name     | required",
            "name 121              | {\"servings\": 1, \"ingredients\": [{\"name\": \"NAME121\"}]}                 | ingredients[0].name     | too_long",
            "quantity 0            | {\"servings\": 1, \"ingredients\": [{\"quantity\": 0, \"name\": \"sel\"}]}     | ingredients[0].quantity | out_of_range",
            "quantity over max     | {\"servings\": 1, \"ingredients\": [{\"quantity\": 1000000.001, \"name\": \"sel\"}]} | ingredients[0].quantity | out_of_range",
            "quantity 4 decimals   | {\"servings\": 1, \"ingredients\": [{\"quantity\": 1.0001, \"name\": \"sel\"}]} | ingredients[0].quantity | too_many_decimals",
            "quantity text         | {\"servings\": 1, \"ingredients\": [{\"quantity\": \"un\", \"name\": \"sel\"}]} | ingredients[0].quantity | format",
            "unit 21               | {\"servings\": 1, \"ingredients\": [{\"unit\": \"UNIT21\", \"name\": \"sel\"}]} | ingredients[0].unit     | too_long",
    })
    void oneFaultyField(String label, String body, String field, String code) throws Exception {
        String sent = body.replace("LINE", LINE).replace("NAME121", "n".repeat(121)).replace("UNIT21", "u".repeat(21));
        mvc.perform(json(post("/api/nutrition/composition"), sent))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("invalid_input"))
                .andExpect(jsonPath("$.errors", Matchers.hasSize(1)))
                .andExpect(jsonPath("$.errors[0].field").value(field))
                .andExpect(jsonPath("$.errors[0].code").value(code))
                .andExpect(jsonPath("$.errors[0].message").isNotEmpty());
    }

    @Test
    void tooManyIngredients() throws Exception {
        String lines = String.join(",", Collections.nCopies(101, LINE));
        mvc.perform(json(post("/api/nutrition/composition"), "{\"servings\": 1, \"ingredients\": [" + lines + "]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("ingredients"))
                .andExpect(jsonPath("$.errors[0].code").value("list_too_long"));
    }

    @Test
    void theLimitsThemselvesAreAccepted() throws Exception {
        String lines = String.join(",", Collections.nCopies(100,
                "{\"quantity\": 1000000, \"unit\": \"" + "u".repeat(20) + "\", \"name\": \"" + "n".repeat(120) + "\"}"));
        mvc.perform(json(post("/api/nutrition/composition"), "{\"servings\": 100, \"ingredients\": [" + lines + "]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.uncounted").value(100));
        mvc.perform(json(post("/api/nutrition/composition"),
                        "{\"servings\": 1, \"ingredients\": [{\"quantity\": 0.001, \"unit\": \"kg\", \"name\": \"sel\"}]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ingredients[0].grams").value(1));
    }

    @Test
    void severalFieldsAtOnce() throws Exception {
        mvc.perform(json(post("/api/nutrition/composition"),
                        "{\"servings\": 0, \"ingredients\": [{\"quantity\": -1, \"unit\": \"" + "u".repeat(21) + "\", \"name\": \"\"}]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[*].field").value(Matchers.contains("servings", "ingredients[0].name",
                        "ingredients[0].quantity", "ingredients[0].unit")))
                .andExpect(jsonPath("$.errors[?(@.field == 'servings')].message")
                        .value("Le nombre de portions doit être compris entre 1 et 100."));
    }

    @Test
    void unreadableBody() throws Exception {
        mvc.perform(json(post("/api/nutrition/composition"), "{not json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("unreadable_request"));
    }
}
