package app.maevidoo.recipes.service;

import static app.maevidoo.recipes.service.RecipeApiTest.body;
import static app.maevidoo.recipes.service.RecipeApiTest.json;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** recipes/T05 AC-1: a creation sent again with the same {@code Idempotency-Key} gives back the recipe it created. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RecipeCreationKeyApiTest {

    private static final String KEY = "Idempotency-Key";

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @BeforeEach
    void emptyDatabase() {
        jdbc.update("delete from recipe");
    }

    private ResultActions create(String title, String key) throws Exception {
        return mvc.perform(json(post("/api/recipes"), body("\"" + title + "\"", "4")).header(KEY, key));
    }

    private static long id(ResultActions result) throws Exception {
        return ((Number) JsonPath.read(result.andReturn().getResponse().getContentAsString(), "$.id")).longValue();
    }

    private long recipes() {
        return jdbc.queryForObject("select count(*) from recipe", Long.class);
    }

    @Test
    void theSameKeyTwiceCreatesOneRecipeAndAnswersItTwice() throws Exception {
        String key = UUID.randomUUID().toString();
        long first = id(create("Tarte", key).andExpect(status().isCreated()));
        long again = id(create("Tarte", key)
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", "/api/recipes/" + first))
                .andExpect(jsonPath("$.title").value("Tarte"))
                .andExpect(jsonPath("$.version").value(0))
                .andExpect(jsonPath("$.photos").isEmpty()));
        assertThat(again).isEqualTo(first);
        assertThat(recipes()).isEqualTo(1);
    }

    @Test
    void aKeyAlreadySeenAnswersItsRecipeWhateverTheBody() throws Exception {
        String key = UUID.randomUUID().toString();
        long first = id(create("Tarte", key));
        long again = id(create("Gâteau", key.toUpperCase()).andExpect(jsonPath("$.title").value("Tarte")));
        assertThat(again).isEqualTo(first);
        assertThat(recipes()).isEqualTo(1);
    }

    @Test
    void twoKeysOrNoKeyCreateTwoRecipes() throws Exception {
        long first = id(create("Tarte", UUID.randomUUID().toString()));
        long second = id(create("Tarte", UUID.randomUUID().toString()));
        long third = id(mvc.perform(json(post("/api/recipes"), body("\"Tarte\"", "4"))).andExpect(status().isCreated()));
        assertThat(first).isNotEqualTo(second).isNotEqualTo(third);
        assertThat(recipes()).isEqualTo(3);
    }

    @Test
    void aRefusedCreationKeepsTheKeyFree() throws Exception {
        String key = UUID.randomUUID().toString();
        create("", key).andExpect(status().isBadRequest());
        create("Tarte", key).andExpect(status().isCreated()).andExpect(jsonPath("$.title").value("Tarte"));
        assertThat(recipes()).isEqualTo(1);
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "abc", "1-1-1-1-1", "0f8fad5b-d9cb-469f-a165-70867728950", "0f8fad5bd9cb469fa16570867728950e"})
    void aKeyThatIsNotAUuidIs400Format(String key) throws Exception {
        create("Tarte", key)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("invalid_input"))
                .andExpect(jsonPath("$.errors[0].field").value(KEY))
                .andExpect(jsonPath("$.errors[0].code").value("format"));
        assertThat(recipes()).isZero();
    }
}
