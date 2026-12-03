package app.maevidoo.recipes.service;

import static app.maevidoo.recipes.service.RecipeApiTest.json;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/** The list filtered by search, category and tag, and the list of tags (task recipes/T03). */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RecipeSearchApiTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @BeforeEach
    void threeRecipes() throws Exception {
        jdbc.update("delete from recipe");
        create("Tarte aux pommes", "dessert", "Pommes", "[\"Été\", \"rapide\"]");
        create("Crème brûlée", "dessert", "Œufs", "[\"classique\"]");
        create("Poulet rôti", "main", "Poulet", "[\"rapide\"]");
    }

    private void create(String title, String category, String ingredient, String tags) throws Exception {
        mvc.perform(json(post("/api/recipes"), """
                {"title": "%s", "servings": 4, "category": "%s", "tags": %s,
                 "ingredients": [{"name": "%s"}, {"name": "Sel 50%%"}], "steps": [{"text": "Cuire"}]}
                """.formatted(title, category, tags, ingredient))).andExpect(status().isCreated());
    }

    // AC-3
    @Test
    void listShowsCategoryAndTags() throws Exception {
        mvc.perform(get("/api/recipes"))
                .andExpect(jsonPath("$.items[*].title").value(contains("Crème brûlée", "Poulet rôti", "Tarte aux pommes")))
                .andExpect(jsonPath("$.items[0].category").value("dessert"))
                .andExpect(jsonPath("$.items[2].tags").value(contains("été", "rapide")));
    }

    // AC-4
    @Test
    void searchFindsEveryWordInTitleIngredientsOrTagsIgnoringCaseAndAccents() throws Exception {
        mvc.perform(get("/api/recipes").param("q", "CREME"))
                .andExpect(jsonPath("$.items[*].title").value(contains("Crème brûlée")));
        mvc.perform(get("/api/recipes").param("q", "oeufs"))
                .andExpect(jsonPath("$.items[*].title").value(contains("Crème brûlée")));
        mvc.perform(get("/api/recipes").param("q", "tarte pommes"))
                .andExpect(jsonPath("$.items[*].title").value(contains("Tarte aux pommes")))
                .andExpect(jsonPath("$.totalItems").value(1));
        mvc.perform(get("/api/recipes").param("q", "rapide"))
                .andExpect(jsonPath("$.items[*].title").value(contains("Poulet rôti", "Tarte aux pommes")));
        mvc.perform(get("/api/recipes").param("q", "tarte poulet"))
                .andExpect(jsonPath("$.items").value(empty()));
    }

    @Test
    void wildcardsAreSearchedAsTyped() throws Exception {
        mvc.perform(get("/api/recipes").param("q", "%"))
                .andExpect(jsonPath("$.totalItems").value(3)); // every recipe has "Sel 50%"
        mvc.perform(get("/api/recipes").param("q", "_"))
                .andExpect(jsonPath("$.items").value(empty()));
    }

    // AC-5
    @Test
    void categoryAndTagFilterAndCombineWithTheSearch() throws Exception {
        mvc.perform(get("/api/recipes").param("category", "dessert"))
                .andExpect(jsonPath("$.items[*].title").value(contains("Crème brûlée", "Tarte aux pommes")));
        mvc.perform(get("/api/recipes").param("tag", "Rapide"))
                .andExpect(jsonPath("$.items[*].title").value(contains("Poulet rôti", "Tarte aux pommes")));
        mvc.perform(get("/api/recipes").param("tag", "rapide").param("category", "dessert"))
                .andExpect(jsonPath("$.items[*].title").value(contains("Tarte aux pommes")));
        mvc.perform(get("/api/recipes").param("tag", "rapide").param("q", "poulet"))
                .andExpect(jsonPath("$.items[*].title").value(contains("Poulet rôti")));
        mvc.perform(get("/api/recipes").param("tag", "rapide").param("tag", "été"))
                .andExpect(jsonPath("$.items[*].title").value(contains("Tarte aux pommes")));
        mvc.perform(get("/api/recipes").param("tag", "inconnue"))
                .andExpect(jsonPath("$.items").value(empty()));
    }

    @Test
    void filteredListIsPaged() throws Exception {
        mvc.perform(get("/api/recipes").param("category", "dessert").param("size", "1").param("page", "1"))
                .andExpect(jsonPath("$.items[*].title").value(contains("Tarte aux pommes")))
                .andExpect(jsonPath("$.totalItems").value(2))
                .andExpect(jsonPath("$.totalPages").value(2));
    }

    @Test
    void badFilterGives400OnTheParameter() throws Exception {
        mvc.perform(get("/api/recipes").param("q", "a".repeat(101)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("q"))
                .andExpect(jsonPath("$.errors[0].code").value("too_long"));
        mvc.perform(get("/api/recipes").param("category", "pizza"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("category"))
                .andExpect(jsonPath("$.errors[0].code").value("format"));
    }

    // AC-5
    @Test
    void tagsInUseMostUsedFirstThenByNameWithTheirCount() throws Exception {
        mvc.perform(get("/api/recipes/tags"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[*].name").value(contains("rapide", "classique", "été")))
                .andExpect(jsonPath("$.items[0].recipes").value(2))
                .andExpect(jsonPath("$.totalItems").value(3));
        mvc.perform(get("/api/recipes/tags").param("size", "2").param("page", "1"))
                .andExpect(jsonPath("$.items[*].name").value(contains("été")))
                .andExpect(jsonPath("$.totalPages").value(2));
    }

    @Test
    void tagSuggestionsHoldTheTextTypedIgnoringCaseAndAccents() throws Exception {
        mvc.perform(get("/api/recipes/tags").param("q", " ETE "))
                .andExpect(jsonPath("$.items[*].name").value(contains("été")))
                .andExpect(jsonPath("$.totalItems").value(1));
        mvc.perform(get("/api/recipes/tags").param("q", "a"))
                .andExpect(jsonPath("$.items[*].name").value(contains("rapide", "classique")));
        mvc.perform(get("/api/recipes/tags").param("q", "%"))
                .andExpect(jsonPath("$.items").value(empty()));
    }
}
