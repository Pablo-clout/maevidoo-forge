package app.maevidoo.recettes;

import static app.maevidoo.recettes.RecetteApiTest.corps;
import static app.maevidoo.recettes.RecetteApiTest.json;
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

/** AC-7 : une erreur inattendue → 500 générique, jamais de trace de pile ni de nom de classe. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RecetteErreurInattendueTest {

    @Autowired
    MockMvc mvc;

    @MockitoBean
    RecetteRepository recettes;

    private static void sansDetailTechnique(MvcResult resultat) throws Exception {
        assertThat(resultat.getResponse().getContentAsString())
                .doesNotContain("Exception", "app.maevidoo", "java.", "org.", "tools.jackson", "at ", "trace", "secret");
    }

    @Test
    void erreurInattendueRend500Generique() throws Exception {
        when(recettes.resumes()).thenThrow(new IllegalStateException("secret: connexion perdue à jdbc:h2"));
        MvcResult resultat = mvc.perform(get("/api/recettes"))
                .andExpect(status().isInternalServerError())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.type").value("about:blank"))
                .andExpect(jsonPath("$.status").value(500))
                .andExpect(jsonPath("$.code").value("erreur_interne"))
                .andExpect(jsonPath("$.title").value("Erreur interne"))
                .andExpect(jsonPath("$.detail").value("Une erreur inattendue est survenue. Réessayez dans un instant."))
                .andReturn();
        sansDetailTechnique(resultat);
    }

    @Test
    void lesReponses4xxNePortentNiTraceNiClasse() throws Exception {
        sansDetailTechnique(mvc.perform(json(post("/api/recettes"), "{\"titre\": ")).andReturn());
        sansDetailTechnique(mvc.perform(json(post("/api/recettes"), corps("\"T\"", "\"4\""))).andReturn());
        sansDetailTechnique(mvc.perform(get("/api/recettes/abc")).andReturn());
    }

    @Test
    void routeOuMethodeInconnuesGardentLeurStatutAuFormatErreur() throws Exception {
        mvc.perform(get("/api/inconnu"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
        mvc.perform(patch("/api/recettes"))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.status").value(405));
        mvc.perform(post("/api/recettes").contentType(MediaType.TEXT_PLAIN).content("x"))
                .andExpect(status().isUnsupportedMediaType())
                .andExpect(jsonPath("$.status").value(415));
    }

    /** Échec du verrou au moment d'écrire (course entre deux modifications) → 409, pas 500. */
    @Test
    void echecDuVerrouAlEcritureRend409() throws Exception {
        RecetteEntite enBase = new RecetteEntite(new RecetteSaisie("Tarte", 4,
                List.of(new Ingredient(null, null, "Sel")), List.of(new Etape("Saler"))), Instant.EPOCH);
        when(recettes.findById(anyLong())).thenReturn(Optional.of(enBase));
        doThrow(new ObjectOptimisticLockingFailureException(RecetteEntite.class, 1L)).when(recettes).flush();
        mvc.perform(json(put("/api/recettes/1"), corps("\"Tarte\"", "4").replaceFirst("\\{", "{\"version\": 0, ")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("version_perimee"));
    }
}
