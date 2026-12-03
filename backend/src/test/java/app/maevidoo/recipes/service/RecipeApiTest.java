package app.maevidoo.recipes.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.matchesPattern;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public class RecipeApiTest {

    static final String DATE_ISO = "\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(\\.\\d{1,3})?Z";

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @BeforeEach
    void emptyDatabase() {
        jdbc.update("delete from recipe");
    }

    public static String body(String title, String servings) {
        return """
                {"title": %s, "servings": %s, "category": "main",
                 "ingredients": [{"quantity": 250, "unit": "g", "name": "Farine"},
                                 {"quantity": 0.5, "unit": null, "name": "Citron"},
                                 {"quantity": null, "unit": "", "name": "Sel"}],
                 "steps": [{"text": "Mélanger"}, {"text": "Cuire"}]}
                """.formatted(title, servings);
    }

    public static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder request, String body) {
        return request.contentType(MediaType.APPLICATION_JSON).content(body);
    }

    long create(String title) throws Exception {
        MvcResult result = mvc.perform(json(post("/api/recipes"), body("\"" + title + "\"", "4")))
                .andExpect(status().isCreated()).andReturn();
        return ((Number) JsonPath.read(result.getResponse().getContentAsString(), "$.id")).longValue();
    }

    // AC-2
    @Test
    void createReturns201LocationAndTheRecipe() throws Exception {
        MvcResult result = mvc.perform(json(post("/api/recipes"), body("\"  Tarte au citron  \"", "6")))
                .andExpect(status().isCreated())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.title").value("Tarte au citron"))
                .andExpect(jsonPath("$.servings").value(6))
                .andExpect(jsonPath("$.version").value(0))
                .andExpect(jsonPath("$.createdAt").value(matchesPattern(DATE_ISO)))
                .andExpect(jsonPath("$.editedAt").value(matchesPattern(DATE_ISO)))
                .andExpect(jsonPath("$.ingredients[*].name").value(contains("Farine", "Citron", "Sel")))
                .andExpect(jsonPath("$.ingredients[1].quantity").value(0.5))
                .andExpect(jsonPath("$.ingredients[2].quantity").doesNotExist())
                .andExpect(jsonPath("$.ingredients[2].unit").doesNotExist())
                .andExpect(jsonPath("$.steps[*].text").value(contains("Mélanger", "Cuire")))
                .andReturn();
        long id = ((Number) JsonPath.read(result.getResponse().getContentAsString(), "$.id")).longValue();
        assertThat(result.getResponse().getHeader("Location")).isEqualTo("/api/recipes/" + id);
        // The quantity is written as a plain number, without trailing zeros nor scientific notation.
        assertThat(result.getResponse().getContentAsString()).contains("\"quantity\":250,", "\"quantity\":0.5,");

        mvc.perform(get("/api/recipes/" + id))
                .andExpect(status().isOk())
                .andExpect(content().json(result.getResponse().getContentAsString(), JsonCompareMode.STRICT));
    }

    @Test
    void unknownFieldsAreIgnored() throws Exception {
        String body = body("\"Tarte\"", "4").replaceFirst("\\{", "{\"id\": 99, \"version\": 7, \"createdAt\": \"x\", \"unknown\": true, ");
        mvc.perform(json(post("/api/recipes"), body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.version").value(0));
    }

    // AC-3
    @Test
    void listSortsByTitleIgnoringCaseAndAccents() throws Exception {
        create("éclair");
        create("Banane");
        create("eau");
        create("Abricot");
        create("Ecrevisse");
        create("Œufs à la neige");
        create("Oignons");
        mvc.perform(get("/api/recipes"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[*].title")
                        .value(contains("Abricot", "Banane", "eau", "éclair", "Ecrevisse", "Œufs à la neige", "Oignons")))
                .andExpect(jsonPath("$.items[0].servings").value(4))
                .andExpect(jsonPath("$.items[0].editedAt").value(matchesPattern(DATE_ISO)))
                .andExpect(jsonPath("$.items[0].ingredients").doesNotExist());
    }

    @Test
    void sameTitlesKeepTheirCreationOrder() throws Exception {
        long first = create("Tarte");
        long second = create("tarte");
        long third = create("Tarté");
        mvc.perform(get("/api/recipes"))
                .andExpect(jsonPath("$.items[*].id").value(contains((int) first, (int) second, (int) third)));
    }

    @Test
    void listEmpty() throws Exception {
        mvc.perform(get("/api/recipes"))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {"items": [], "page": 0, "size": 20, "totalItems": 0, "totalPages": 0}""", JsonCompareMode.STRICT));
    }

    @Test
    void listIsPaged() throws Exception {
        for (String title : new String[] {"Crêpes", "Abricot", "Banane", "Daube", "Éclair"}) {
            create(title);
        }
        mvc.perform(get("/api/recipes").param("page", "0").param("size", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[*].title").value(contains("Abricot", "Banane")))
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(2))
                .andExpect(jsonPath("$.totalItems").value(5))
                .andExpect(jsonPath("$.totalPages").value(3));
        mvc.perform(get("/api/recipes").param("page", "1").param("size", "2"))
                .andExpect(jsonPath("$.items[*].title").value(contains("Crêpes", "Daube")));
        mvc.perform(get("/api/recipes").param("page", "2").param("size", "2"))
                .andExpect(jsonPath("$.items[*].title").value(contains("Éclair")));
        mvc.perform(get("/api/recipes").param("page", "3").param("size", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items").isEmpty())
                .andExpect(jsonPath("$.page").value(3))
                .andExpect(jsonPath("$.totalItems").value(5));
    }

    @Test
    void defaultPageHoldsTwentyRecipes() throws Exception {
        for (int i = 0; i < 21; i++) {
            create("Recette %02d".formatted(i));
        }
        mvc.perform(get("/api/recipes"))
                .andExpect(jsonPath("$.items", hasSize(20)))
                .andExpect(jsonPath("$.size").value(20))
                .andExpect(jsonPath("$.totalPages").value(2));
        mvc.perform(get("/api/recipes").param("size", "100"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(21)));
    }

    @ParameterizedTest
    @CsvSource({"page, -1, out_of_range", "page, 21474837, out_of_range", "size, 0, out_of_range",
            "size, 101, out_of_range", "page, abc, format", "size, 1.5, format", "page, 99999999999, format"})
    void badPageParametersGive400OnTheParameter(String name, String value, String code) throws Exception {
        mvc.perform(get("/api/recipes").param(name, value))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("invalid_input"))
                .andExpect(jsonPath("$.errors", hasSize(1)))
                .andExpect(jsonPath("$.errors[0].field").value(name))
                .andExpect(jsonPath("$.errors[0].code").value(code))
                .andExpect(jsonPath("$.errors[0].message").isNotEmpty());
    }

    @ParameterizedTest
    @ValueSource(strings = {"999999", "abc", "1.5", "-1", "99999999999999999999999"})
    void unknownOrNonNumericIdGives404OnAllMethods(String id) throws Exception {
        String path = "/api/recipes/" + id;
        String edit = body("\"Tarte\"", "4").replaceFirst("\\{", "{\"version\": 0, ");
        for (MockHttpServletRequestBuilder request : new MockHttpServletRequestBuilder[] {
                get(path), delete(path), json(put(path), edit)}) {
            mvc.perform(request)
                    .andExpect(status().isNotFound())
                    .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                    .andExpect(jsonPath("$.type").value("about:blank"))
                    .andExpect(jsonPath("$.status").value(404))
                    .andExpect(jsonPath("$.code").value("recipe_not_found"))
                    .andExpect(jsonPath("$.title").value("Recette introuvable"))
                    .andExpect(jsonPath("$.errors").doesNotExist());
        }
    }

    // AC-4
    @Test
    void editWithTheVersionReadReplacesEverything() throws Exception {
        long id = create("Tarte");
        String before = mvc.perform(get("/api/recipes/" + id)).andReturn().getResponse().getContentAsString();
        String edit = """
                {"version": 0, "title": "Tarte fine", "servings": 8, "category": "dessert", "tags": ["Été", "rapide"],
                 "ingredients": [{"quantity": 1.25, "unit": "kg", "name": "Pommes"}],
                 "steps": [{"text": "Étaler"}, {"text": "Garnir"}, {"text": "Cuire"}]}
                """;
        String after = mvc.perform(json(put("/api/recipes/" + id), edit))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id))
                .andExpect(jsonPath("$.version").value(1))
                .andExpect(jsonPath("$.title").value("Tarte fine"))
                .andExpect(jsonPath("$.servings").value(8))
                .andExpect(jsonPath("$.category").value("dessert"))
                .andExpect(jsonPath("$.tags").value(contains("été", "rapide")))
                .andExpect(jsonPath("$.ingredients", hasSize(1)))
                .andExpect(jsonPath("$.ingredients[0].quantity").value(1.25))
                .andExpect(jsonPath("$.steps[*].text").value(contains("Étaler", "Garnir", "Cuire")))
                .andReturn().getResponse().getContentAsString();
        assertThat((String) JsonPath.read(after, "$.createdAt")).isEqualTo(JsonPath.read(before, "$.createdAt"));
        assertThat(Instant.parse(JsonPath.read(after, "$.editedAt")))
                .isAfter(Instant.parse(JsonPath.read(before, "$.editedAt")));
        mvc.perform(get("/api/recipes/" + id)).andExpect(content().json(after, JsonCompareMode.STRICT));
    }

    @Test
    void editWithStaleVersionReturns409AndChangesNothing() throws Exception {
        long id = create("Tarte");
        String first = body("\"Première\"", "4").replaceFirst("\\{", "{\"version\": 0, ");
        String second = body("\"Seconde\"", "5").replaceFirst("\\{", "{\"version\": 0, ");
        mvc.perform(json(put("/api/recipes/" + id), first)).andExpect(status().isOk());
        String before = mvc.perform(get("/api/recipes/" + id)).andReturn().getResponse().getContentAsString();

        mvc.perform(json(put("/api/recipes/" + id), second))
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("stale_version"))
                .andExpect(jsonPath("$.status").value(409));
        mvc.perform(get("/api/recipes/" + id)).andExpect(content().json(before, JsonCompareMode.STRICT));
    }

    // AC-5
    @Test
    void deleteReturns204ThenTheRecipeIsGone() throws Exception {
        long id = create("Tarte");
        long other = create("Gâteau");
        mvc.perform(delete("/api/recipes/" + id)).andExpect(status().isNoContent()).andExpect(content().string(""));
        mvc.perform(get("/api/recipes/" + id)).andExpect(status().isNotFound());
        mvc.perform(get("/api/recipes"))
                .andExpect(jsonPath("$.items[*].id").value(contains((int) other)));
        mvc.perform(delete("/api/recipes/" + id)).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("recipe_not_found"));
        assertThat(jdbc.queryForObject("select count(*) from recipe_ingredient where recipe_id = ?", Long.class, id)).isZero();
        assertThat(jdbc.queryForObject("select count(*) from recipe_step where recipe_id = ?", Long.class, id)).isZero();
    }
}
