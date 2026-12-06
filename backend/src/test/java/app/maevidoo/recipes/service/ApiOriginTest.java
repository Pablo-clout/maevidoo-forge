package app.maevidoo.recipes.service;

import static app.maevidoo.recipes.service.RecipeApiTest.body;
import static app.maevidoo.recipes.service.RecipeApiTest.json;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import app.maevidoo.recipes.business.PhotoImageTest;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.RequestBuilder;

/**
 * recipes/T05 AC-6 (C-10): a write sent by a page of another site (its {@code Origin} is not the API's) is
 * refused, 403 {@code forbidden_origin}, nothing changed; the app's own origin and a request without
 * {@code Origin} pass. MockMvc's requests go to {@code http://localhost} (port 80).
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ApiOriginTest {

    private static final String ORIGIN = "Origin";
    private static final String FOREIGN = "https://evil.example";
    private static final String SAME = "http://localhost";

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    private long id;

    @BeforeEach
    void oneRecipe() throws Exception {
        jdbc.update("delete from recipe");
        String created = mvc.perform(json(post("/api/recipes"), body("\"Tarte\"", "4")))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        id = ((Number) JsonPath.read(created, "$.id")).longValue();
    }

    private ResultActions refused(RequestBuilder request) throws Exception {
        return mvc.perform(request)
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.code").value("forbidden_origin"))
                .andExpect(jsonPath("$.title").value("Origine refusée"));
    }

    private long count(String table) {
        return jdbc.queryForObject("select count(*) from " + table, Long.class);
    }

    @ParameterizedTest
    @ValueSource(strings = {FOREIGN, "http://localhost:4200", "https://localhost", "null"})
    void aCreationFromAnotherOriginIsRefused(String origin) throws Exception {
        refused(json(post("/api/recipes"), body("\"Autre\"", "4")).header(ORIGIN, origin));
        assertThat(count("recipe")).isEqualTo(1);
    }

    @Test
    void anEditADeletionAndAPhotoFromAnotherOriginAreRefused() throws Exception {
        refused(json(put("/api/recipes/" + id), body("\"Autre\"", "4").replaceFirst("\\{", "{\"version\": 0, "))
                .header(ORIGIN, FOREIGN));
        refused(delete("/api/recipes/" + id).header(ORIGIN, FOREIGN));
        MockMultipartFile file = new MockMultipartFile("file", "x.png", "image/png", PhotoImageTest.image("png", 40, 30));
        refused(multipart("/api/recipes/" + id + "/photos").file(file).header(ORIGIN, FOREIGN));
        assertThat(count("recipe")).isEqualTo(1);
        assertThat(count("recipe_photo")).isZero();
        mvc.perform(get("/api/recipes/" + id)).andExpect(jsonPath("$.title").value("Tarte"));
    }

    @Test
    void theAppsOwnOriginAndNoOriginPass() throws Exception {
        mvc.perform(json(post("/api/recipes"), body("\"Même origine\"", "4")).header(ORIGIN, SAME))
                .andExpect(status().isCreated());
        mvc.perform(delete("/api/recipes/" + id).header(ORIGIN, SAME)).andExpect(status().isNoContent());
        mvc.perform(json(post("/api/recipes"), body("\"Sans origine\"", "4"))).andExpect(status().isCreated());
        assertThat(count("recipe")).isEqualTo(2);
    }

    /** The dev proxy keeps the browser's Host: the app at localhost:4200 writes to the API behind it. */
    @Test
    void theDevProxyPasses() throws Exception {
        mvc.perform(json(post("/api/recipes"), body("\"Par le proxy\"", "4"))
                        .with(request -> {
                            request.setServerName("localhost");
                            request.setServerPort(4200);
                            return request;
                        })
                        .header(ORIGIN, "http://localhost:4200"))
                .andExpect(status().isCreated());
    }

    @Test
    void readsFromAnotherOriginAreNotChecked() throws Exception {
        mvc.perform(get("/api/recipes/" + id).header(ORIGIN, FOREIGN)).andExpect(status().isOk());
    }
}
