package app.maevidoo.recettes;

import static app.maevidoo.recettes.RecetteApiTest.corps;
import static app.maevidoo.recettes.RecetteApiTest.json;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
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
import org.springframework.test.web.servlet.ResultActions;

/** AC-6 : saisies refusées par HTTP — 400 au format erreur, un message par champ, rien d'écrit. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RecetteSaisieInvalideTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @BeforeEach
    void viderLaBase() {
        jdbc.update("delete from recette");
    }

    private ResultActions creer(String corps) throws Exception {
        return mvc.perform(json(post("/api/recettes"), corps));
    }

    private void rienNEstEcrit() {
        assertThat(jdbc.queryForObject("select count(*) from recette", Long.class)).isZero();
        assertThat(jdbc.queryForObject("select count(*) from recette_ingredient", Long.class)).isZero();
    }

    @Test
    void plusieursChampsFautifsUnMessageChacun() throws Exception {
        String corps = """
                {"titre": "   ", "portions": 0,
                 "ingredients": [{"quantite": 0, "unite": "%s", "nom": ""}, {"quantite": 1.0001, "nom": "Sel"}],
                 "etapes": []}
                """.formatted("u".repeat(21));
        creer(corps)
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.type").value("about:blank"))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.code").value("saisie_invalide"))
                .andExpect(jsonPath("$.title").value("Saisie invalide"))
                .andExpect(jsonPath("$.erreurs[*].champ").value(containsInAnyOrder("titre", "portions",
                        "ingredients[0].nom", "ingredients[0].quantite", "ingredients[0].unite",
                        "ingredients[1].quantite", "etapes")))
                .andExpect(jsonPath("$.erreurs[*].code").value(containsInAnyOrder("obligatoire", "hors_limites",
                        "obligatoire", "hors_limites", "trop_long", "trop_de_decimales", "liste_vide")))
                .andExpect(jsonPath("$.erreurs[?(@.champ == 'titre')].message").value("Le titre est obligatoire."))
                .andExpect(jsonPath("$.erreurs[?(@.champ == 'portions')].message")
                        .value("Le nombre de portions doit être compris entre 1 et 100."))
                .andExpect(jsonPath("$.erreurs[?(@.champ == 'ingredients[0].nom')].message")
                        .value("Le nom de l’ingrédient 1 est obligatoire."));
        rienNEstEcrit();
    }

    @Test
    void valeursMaximalesAcceptees() throws Exception {
        String corps = """
                {"titre": "%s", "portions": 100,
                 "ingredients": [{"quantite": 1000000, "unite": "%s", "nom": "%s"}, {"quantite": 0.001, "nom": "b"}],
                 "etapes": [{"texte": "%s"}]}
                """.formatted("t".repeat(120), "u".repeat(20), "n".repeat(120), "e".repeat(2000));
        String reponse = creer(corps).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        assertThat(reponse).contains("\"quantite\":1000000,", "\"quantite\":0.001,");
        assertThat((String) JsonPath.read(reponse, "$.titre")).hasSize(120);
    }

    @Test
    void messagesEnFrancaisQuelleQueSoitLaLangueDemandee() throws Exception {
        String corps = """
                {"titre": "T", "portions": 4, "ingredients": [{"nom": "a"}], "etapes": [{"texte": "%s"}]}
                """.formatted("e".repeat(2001));
        mvc.perform(json(post("/api/recettes"), corps).header("Accept-Language", "en-US"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.title").value("Saisie invalide"))
                .andExpect(jsonPath("$.erreurs[0].champ").value("etapes[0].texte"))
                .andExpect(jsonPath("$.erreurs[0].message")
                        .value("Le texte de l’étape 1 ne doit pas dépasser 2\u202F000 caractères."));
        rienNEstEcrit();
    }

    /** Mend X1 : un exposant énorme est refusé vite (400), jamais en 500 ni en minutes de calcul. */
    @ParameterizedTest
    @ValueSource(strings = {"1e1000000000", "1e100000000", "-1e1000000000", "1e-1000000000"})
    @Timeout(10)
    void quantiteAExposantEnormeRefuseeEn400(String quantite) throws Exception {
        String corps = corps("\"Tarte\"", "4").replace("\"quantite\": 0.5", "\"quantite\": " + quantite);
        String code = quantite.equals("1e-1000000000") ? "trop_de_decimales" : "hors_limites";
        creer(corps)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.erreurs[0].champ").value("ingredients[1].quantite"))
                .andExpect(jsonPath("$.erreurs[0].code").value(code));
        rienNEstEcrit();

        String cree = creer(corps("\"Tarte\"", "4")).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long id = ((Number) JsonPath.read(cree, "$.id")).longValue();
        mvc.perform(json(put("/api/recettes/" + id), corps.replaceFirst("\\{", "{\"version\": 0, ")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.erreurs[0].code").value(code));
        mvc.perform(get("/api/recettes/" + id)).andExpect(content().json(cree, JsonCompareMode.STRICT));
        jdbc.update("delete from recette");
    }

    /** Mend X2 : au-delà de 100 entrées, une seule erreur pour la liste, pas une par entrée. */
    @Test
    void listeTropLongueUneSeuleErreur() throws Exception {
        String ingredients = String.join(",", java.util.Collections.nCopies(5000, "{\"nom\": \"\"}"));
        String etapes = String.join(",", java.util.Collections.nCopies(5000, "{\"texte\": \"\"}"));
        creer("{\"titre\": \"T\", \"portions\": 4, \"ingredients\": [" + ingredients + "], \"etapes\": [" + etapes + "]}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.erreurs[*].champ").value(containsInAnyOrder("ingredients", "etapes")))
                .andExpect(jsonPath("$.erreurs[*].code").value(containsInAnyOrder("liste_trop_longue", "liste_trop_longue")));
        rienNEstEcrit();
    }

    @Test
    void titreDe121Refuse() throws Exception {
        creer(corps("\"" + "t".repeat(121) + "\"", "4"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.erreurs[0].champ").value("titre"))
                .andExpect(jsonPath("$.erreurs[0].code").value("trop_long"))
                .andExpect(jsonPath("$.erreurs[0].message").value("Le titre ne doit pas dépasser 120 caractères."));
        rienNEstEcrit();
    }

    @ParameterizedTest
    @ValueSource(strings = {"2.5", "\"4\"", "4.0", "true", "99999999999"})
    void portionsNonEntieresRefusees(String portions) throws Exception {
        creer(corps("\"Tarte\"", portions))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("saisie_invalide"))
                .andExpect(jsonPath("$.erreurs[0].champ").value("portions"))
                .andExpect(jsonPath("$.erreurs[0].code").value("format"))
                .andExpect(jsonPath("$.erreurs[0].message").value("Cette valeur n’a pas le bon format."));
        rienNEstEcrit();
    }

    @Test
    void quantiteEnTexteRefuseeAvecSonIndex() throws Exception {
        creer(corps("\"Tarte\"", "4").replace("\"quantite\": 0.5", "\"quantite\": \"0.5\""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.erreurs[0].champ").value("ingredients[1].quantite"))
                .andExpect(jsonPath("$.erreurs[0].code").value("format"));
        rienNEstEcrit();
    }

    @ParameterizedTest
    @ValueSource(strings = {"{\"titre\": ", "pas du json", "", "null", "[1, 2]"})
    void jsonIllisible(String corps) throws Exception {
        creer(corps)
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("requete_illisible"))
                .andExpect(jsonPath("$.title").value("Requête illisible"))
                .andExpect(jsonPath("$.erreurs").doesNotExist());
        rienNEstEcrit();
    }

    @Test
    void versionAbsenteDUnPutRefuseeEtRienNEstModifie() throws Exception {
        String cree = creer(corps("\"Tarte\"", "4")).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long id = ((Number) JsonPath.read(cree, "$.id")).longValue();
        mvc.perform(json(put("/api/recettes/" + id), corps("\"Autre\"", "5")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("saisie_invalide"))
                .andExpect(jsonPath("$.erreurs[0].champ").value("version"))
                .andExpect(jsonPath("$.erreurs[0].code").value("obligatoire"));
        mvc.perform(json(put("/api/recettes/" + id), corps("\"Autre\"", "5").replaceFirst("\\{", "{\"version\": 0.5, ")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.erreurs[0].champ").value("version"))
                .andExpect(jsonPath("$.erreurs[0].code").value("format"));
        mvc.perform(json(put("/api/recettes/" + id), "{\"version\": 0, \"titre\": \"\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/recettes/" + id)).andExpect(content().json(cree, JsonCompareMode.STRICT));
    }
}
