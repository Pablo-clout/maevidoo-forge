package app.maevidoo.recipes.service;

import static app.maevidoo.recipes.service.RecipeApiTest.body;
import static app.maevidoo.recipes.service.RecipeApiTest.json;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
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

import app.maevidoo.recipes.api.Ingredient;
import app.maevidoo.recipes.api.RecipeInput;
import app.maevidoo.recipes.api.Step;
import app.maevidoo.recipes.data.RecipeEntity;
import app.maevidoo.recipes.data.RecipeRepository;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentMatchers;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.util.ReflectionTestUtils;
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

    private static void assertNoTechnicalDetail(MvcResult result) throws Exception {
        assertThat(result.getResponse().getContentAsString())
                .doesNotContain("Exception", "app.maevidoo", "java.", "org.", "tools.jackson", "at ", "trace", "secret");
    }

    @Test
    void unexpectedErrorGives500Generic() throws Exception {
        when(recipes.findAll(ArgumentMatchers.<Specification<RecipeEntity>>any(), any(Pageable.class))).thenThrow(new IllegalStateException("secret: connection lost to jdbc:h2"));
        MvcResult result = mvc.perform(get("/api/recipes"))
                .andExpect(status().isInternalServerError())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.type").value("about:blank"))
                .andExpect(jsonPath("$.status").value(500))
                .andExpect(jsonPath("$.code").value("internal_error"))
                .andExpect(jsonPath("$.title").value("Erreur interne"))
                .andExpect(jsonPath("$.detail").value("Une erreur inattendue est survenue. Réessayez dans un instant."))
                .andReturn();
        assertNoTechnicalDetail(result);
    }

    /**
     * recipes/T05 AC-1: two creations with the same new key at once — the second loses on the unique key when
     * writing, and answers the recipe the first one created (201), not a 500.
     */
    @Test
    void theSameKeyTwiceAtOnceAnswersTheFirstRecipe() throws Exception {
        RecipeEntity first = new RecipeEntity(new RecipeInput("Tarte", 4, "main",
                List.of(new Ingredient(null, null, "Sel")), List.of(new Step("Saler")), List.of()), Instant.EPOCH, null);
        ReflectionTestUtils.setField(first, "id", 7L);
        UUID key = UUID.randomUUID();
        when(recipes.findByCreationKey(key)).thenReturn(Optional.empty(), Optional.of(first));
        when(recipes.saveAndFlush(any(RecipeEntity.class))).thenThrow(new DataIntegrityViolationException("unique"));
        mvc.perform(json(post("/api/recipes"), body("\"Tarte\"", "4")).header("Idempotency-Key", key.toString()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(7))
                .andExpect(jsonPath("$.title").value("Tarte"));
    }

    @Test
    void responses4xxCarryNoTraceNorClass() throws Exception {
        assertNoTechnicalDetail(mvc.perform(json(post("/api/recipes"), "{\"title\": ")).andReturn());
        assertNoTechnicalDetail(mvc.perform(json(post("/api/recipes"), body("\"T\"", "\"4\""))).andReturn());
        assertNoTechnicalDetail(mvc.perform(get("/api/recipes/abc")).andReturn());
    }

    @Test
    void unknownRouteOrMethodKeepTheirStatusInErrorFormat() throws Exception {
        mvc.perform(get("/api/unknown"))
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
    void lockFailureAtWriteReturns409() throws Exception {
        RecipeEntity stored = new RecipeEntity(new RecipeInput("Tarte", 4, "main",
                List.of(new Ingredient(null, null, "Sel")), List.of(new Step("Saler")), List.of()), Instant.EPOCH, null);
        when(recipes.findById(anyLong())).thenReturn(Optional.of(stored));
        doThrow(new ObjectOptimisticLockingFailureException(RecipeEntity.class, 1L)).when(recipes).flush();
        mvc.perform(json(put("/api/recipes/1"), body("\"Tarte\"", "4").replaceFirst("\\{", "{\"version\": 0, ")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("stale_version"));
    }
}
