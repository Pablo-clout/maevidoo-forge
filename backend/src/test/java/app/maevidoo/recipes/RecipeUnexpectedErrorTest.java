package app.maevidoo.recipes;

import static app.maevidoo.recipes.RecipeApiTest.body;
import static app.maevidoo.recipes.RecipeApiTest.json;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/** AC-7: an unexpected error → generic 500, never a stack trace nor a class name. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RecipeUnexpectedErrorTest {

    @Autowired
    MockMvc mvc;

    @MockitoBean
    RecipeRepository recipes;

    private static void sansDetailTechnique(MvcResult result) throws Exception {
        assertThat(result.getResponse().getContentAsString())
                .doesNotContain("Exception", "app.maevidoo", "java.", "org.", "tools.jackson", "at ", "trace", "secret");
    }

    @Test
    void unexpectedErrorGives500Generic() throws Exception {
                when(recipes.resumes()).thenThrow(new IllegalStateException("secret: connection lost to jdbc:h2"));
        MvcResult result = mvc.perform(get("/api/recipes"))
                .andExpect(status().isInternalServerError())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.type").value("about:blank"))
                .andExpect(jsonPath("$.status").value(500))
                .andExpect(jsonPath("$.code").value("internal_error"))
                .andExpect(jsonPath("$.title").value("Internal error"))
                                .andExpect(jsonPath("$.detail").value("An unexpected error occurred. Try again in a moment."))
                .andReturn();
        sansDetailTechnique(result);
    }

    @Test
    void lesReponses4xxNePortentNiTraceNiClasse() throws Exception {
        sansDetailTechnique(mvc.perform(json(post("/api/recipes"), "{\"title\": ")).andReturn());
        sansDetailTechnique(mvc.perform(json(post("/api/recipes"), body("\"T\"", "\"4\""))).andReturn());
        sansDetailTechnique(mvc.perform(get("/api/recipes/abc")).andReturn());
    }

    @Test
    void routeOuMethodeInconnuesGardentLeurStatusAuFormatError() throws Exception {
        mvc.perform(get("/api/inconnu"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
        mvc.perform(patch("/api/recipes"))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.status").value(405));
        mvc.perform(post("/api/recipes").contentType(MediaType.TEXT_PLAIN).content("x"))
                .andExpect(status().isUnsupportedMediaType())
                .andExpect(jsonPath("$.status").value(415));
    }

        /** Lock failure at write time (race between two edits) → 409, not 500. */
    @Test
    void failureDuLockAlEcritureRend409() throws Exception {
        RecipeEntity enBase = new RecipeEntity(new RecipeInput("Tarte", 4,
                List.of(new Ingredient(null, null, "Sel")), List.of(new Step("Saler"))), Instant.EPOCH);
        when(recipes.findById(anyLong())).thenReturn(Optional.of(enBase));
        doThrow(new ObjectOptimisticLockingFailureException(RecipeEntity.class, 1L)).when(recipes).flush();
        mvc.perform(json(put("/api/recipes/1"), body("\"Tarte\"", "4").replaceFirst("\\{", "{\"version\": 0, ")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("stale_version"));
    }
}
