package app.maevidoo.recettes;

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
class RecetteApiTest {

    static final String DATE_ISO = "\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(\\.\\d{1,3})?Z";

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @BeforeEach
    void viderLaBase() {
        jdbc.update("delete from recette");
    }

    static String corps(String titre, String portions) {
        return """
                {"titre": %s, "portions": %s,
                 "ingredients": [{"quantite": 250, "unite": "g", "nom": "Farine"},
                                 {"quantite": 0.5, "unite": null, "nom": "Citron"},
                                 {"quantite": null, "unite": "", "nom": "Sel"}],
                 "etapes": [{"texte": "Mélanger"}, {"texte": "Cuire"}]}
                """.formatted(titre, portions);
    }

    static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder requete, String corps) {
        return requete.contentType(MediaType.APPLICATION_JSON).content(corps);
    }

    long creer(String titre) throws Exception {
        MvcResult resultat = mvc.perform(json(post("/api/recettes"), corps("\"" + titre + "\"", "4")))
                .andExpect(status().isCreated()).andReturn();
        return ((Number) JsonPath.read(resultat.getResponse().getContentAsString(), "$.id")).longValue();
    }

    // AC-2
    @Test
    void creerRend201LocationEtLaRecette() throws Exception {
        MvcResult resultat = mvc.perform(json(post("/api/recettes"), corps("\"  Tarte au citron  \"", "6")))
                .andExpect(status().isCreated())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.titre").value("Tarte au citron"))
                .andExpect(jsonPath("$.portions").value(6))
                .andExpect(jsonPath("$.version").value(0))
                .andExpect(jsonPath("$.creeeLe").value(matchesPattern(DATE_ISO)))
                .andExpect(jsonPath("$.modifieeLe").value(matchesPattern(DATE_ISO)))
                .andExpect(jsonPath("$.ingredients[*].nom").value(contains("Farine", "Citron", "Sel")))
                .andExpect(jsonPath("$.ingredients[1].quantite").value(0.5))
                .andExpect(jsonPath("$.ingredients[2].quantite").doesNotExist())
                .andExpect(jsonPath("$.ingredients[2].unite").doesNotExist())
                .andExpect(jsonPath("$.etapes[*].texte").value(contains("Mélanger", "Cuire")))
                .andReturn();
        long id = ((Number) JsonPath.read(resultat.getResponse().getContentAsString(), "$.id")).longValue();
        assertThat(resultat.getResponse().getHeader("Location")).isEqualTo("/api/recettes/" + id);
        // La quantité est écrite en nombre simple, sans zéros de fin ni notation scientifique.
        assertThat(resultat.getResponse().getContentAsString()).contains("\"quantite\":250,", "\"quantite\":0.5,");

        mvc.perform(get("/api/recettes/" + id))
                .andExpect(status().isOk())
                .andExpect(content().json(resultat.getResponse().getContentAsString(), JsonCompareMode.STRICT));
    }

    @Test
    void lesChampsInconnusSontIgnores() throws Exception {
        String corps = corps("\"Tarte\"", "4").replaceFirst("\\{", "{\"id\": 99, \"version\": 7, \"creeeLe\": \"x\", \"inconnu\": true, ");
        mvc.perform(json(post("/api/recettes"), corps))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.version").value(0));
    }

    // AC-3
    @Test
    void listerTrieParTitreSansCasseNiAccents() throws Exception {
        creer("éclair");
        creer("Banane");
        creer("eau");
        creer("Abricot");
        creer("Ecrevisse");
        mvc.perform(get("/api/recettes"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].titre").value(contains("Abricot", "Banane", "eau", "éclair", "Ecrevisse")))
                .andExpect(jsonPath("$[0].portions").value(4))
                .andExpect(jsonPath("$[0].modifieeLe").value(matchesPattern(DATE_ISO)))
                .andExpect(jsonPath("$[0].ingredients").doesNotExist());
    }

    @Test
    void listeVide() throws Exception {
        mvc.perform(get("/api/recettes")).andExpect(status().isOk()).andExpect(content().json("[]"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"999999", "abc", "1.5", "-1", "99999999999999999999999"})
    void idInconnuOuNonNumeriqueRend404SurToutesLesMethodes(String id) throws Exception {
        String chemin = "/api/recettes/" + id;
        String modification = corps("\"Tarte\"", "4").replaceFirst("\\{", "{\"version\": 0, ");
        for (MockHttpServletRequestBuilder requete : new MockHttpServletRequestBuilder[] {
                get(chemin), delete(chemin), json(put(chemin), modification)}) {
            mvc.perform(requete)
                    .andExpect(status().isNotFound())
                    .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                    .andExpect(jsonPath("$.type").value("about:blank"))
                    .andExpect(jsonPath("$.status").value(404))
                    .andExpect(jsonPath("$.code").value("recette_introuvable"))
                    .andExpect(jsonPath("$.title").value("Recette introuvable"))
                    .andExpect(jsonPath("$.erreurs").doesNotExist());
        }
    }

    // AC-4
    @Test
    void modifierAvecLaVersionLueRemplaceTout() throws Exception {
        long id = creer("Tarte");
        String avant = mvc.perform(get("/api/recettes/" + id)).andReturn().getResponse().getContentAsString();
        String modification = """
                {"version": 0, "titre": "Tarte fine", "portions": 8,
                 "ingredients": [{"quantite": 1.25, "unite": "kg", "nom": "Pommes"}],
                 "etapes": [{"texte": "Étaler"}, {"texte": "Garnir"}, {"texte": "Cuire"}]}
                """;
        String apres = mvc.perform(json(put("/api/recettes/" + id), modification))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id))
                .andExpect(jsonPath("$.version").value(1))
                .andExpect(jsonPath("$.titre").value("Tarte fine"))
                .andExpect(jsonPath("$.portions").value(8))
                .andExpect(jsonPath("$.ingredients", hasSize(1)))
                .andExpect(jsonPath("$.ingredients[0].quantite").value(1.25))
                .andExpect(jsonPath("$.etapes[*].texte").value(contains("Étaler", "Garnir", "Cuire")))
                .andReturn().getResponse().getContentAsString();
        assertThat((String) JsonPath.read(apres, "$.creeeLe")).isEqualTo(JsonPath.read(avant, "$.creeeLe"));
        assertThat(Instant.parse(JsonPath.read(apres, "$.modifieeLe")))
                .isAfter(Instant.parse(JsonPath.read(avant, "$.modifieeLe")));
        mvc.perform(get("/api/recettes/" + id)).andExpect(content().json(apres, JsonCompareMode.STRICT));
    }

    @Test
    void modifierAvecUneVersionDepasseeRend409EtNeModifieRien() throws Exception {
        long id = creer("Tarte");
        String premiere = corps("\"Première\"", "4").replaceFirst("\\{", "{\"version\": 0, ");
        String seconde = corps("\"Seconde\"", "5").replaceFirst("\\{", "{\"version\": 0, ");
        mvc.perform(json(put("/api/recettes/" + id), premiere)).andExpect(status().isOk());
        String avant = mvc.perform(get("/api/recettes/" + id)).andReturn().getResponse().getContentAsString();

        mvc.perform(json(put("/api/recettes/" + id), seconde))
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("version_perimee"))
                .andExpect(jsonPath("$.status").value(409));
        mvc.perform(get("/api/recettes/" + id)).andExpect(content().json(avant, JsonCompareMode.STRICT));
    }

    // AC-5
    @Test
    void supprimerRend204PuisLaRecetteADisparu() throws Exception {
        long id = creer("Tarte");
        long autre = creer("Gâteau");
        mvc.perform(delete("/api/recettes/" + id)).andExpect(status().isNoContent()).andExpect(content().string(""));
        mvc.perform(get("/api/recettes/" + id)).andExpect(status().isNotFound());
        mvc.perform(get("/api/recettes"))
                .andExpect(jsonPath("$[*].id").value(contains((int) autre)));
        mvc.perform(delete("/api/recettes/" + id)).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("recette_introuvable"));
        assertThat(jdbc.queryForObject("select count(*) from recette_ingredient where recette_id = ?", Long.class, id)).isZero();
        assertThat(jdbc.queryForObject("select count(*) from recette_etape where recette_id = ?", Long.class, id)).isZero();
    }
}
