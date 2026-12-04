package app.maevidoo.recipes.service;

import static app.maevidoo.recipes.business.PhotoImageTest.image;
import static app.maevidoo.recipes.service.RecipeApiTest.body;
import static app.maevidoo.recipes.service.RecipeApiTest.json;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import jakarta.persistence.EntityManagerFactory;
import org.hamcrest.Matchers;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/** AC-5: the list reads the covers of a whole page in one query, never one per recipe. */
@SpringBootTest(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RecipePhotoQueryCountTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    EntityManagerFactory entityManagerFactory;

    @BeforeEach
    void emptyDatabase() {
        jdbc.update("delete from recipe");
    }

    private void createWithPhoto(String title) throws Exception {
        String response = mvc.perform(json(post("/api/recipes"), body("\"" + title + "\"", "4")))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        long id = ((Number) JsonPath.read(response, "$.id")).longValue();
        mvc.perform(multipart("/api/recipes/" + id + "/photos")
                .file(new MockMultipartFile("file", image("jpg", 20, 20)))).andExpect(status().isCreated());
    }

    /** Statements the list of all the recipes runs. */
    private long statementsOfTheList(int expectedItems) throws Exception {
        Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
        statistics.clear();
        mvc.perform(get("/api/recipes").param("size", "100"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(expectedItems))
                .andExpect(jsonPath("$.items[*].coverPhotoId", Matchers.everyItem(Matchers.notNullValue())));
        return statistics.getPrepareStatementCount();
    }

    @Test
    void theNumberOfQueriesDoesNotGrowWithTheRecipes() throws Exception {
        createWithPhoto("Recette 0");
        long withOne = statementsOfTheList(1);
        for (int i = 1; i < 12; i++) {
            createWithPhoto("Recette " + i);
        }
        assertThat(statementsOfTheList(12)).isEqualTo(withOne);
    }
}
