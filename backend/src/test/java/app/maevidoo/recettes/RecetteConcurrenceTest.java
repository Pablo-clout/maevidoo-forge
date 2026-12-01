package app.maevidoo.recettes;

import static app.maevidoo.recettes.RecetteApiTest.corps;
import static app.maevidoo.recettes.RecetteApiTest.json;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.support.TransactionTemplate;

/** AC-4 : deux modifications avec la même version — une seule passe, l'autre reçoit 409. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RecetteConcurrenceTest {

    private static final int TOURS = 20;

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    RecetteRepository recettes;

    @Autowired
    RecetteService service;

    @Autowired
    TransactionTemplate transactions;

    @BeforeEach
    void viderLaBase() {
        jdbc.update("delete from recette");
    }

    private long creer() throws Exception {
        String reponse = mvc.perform(json(post("/api/recettes"), corps("\"Tarte\"", "4")))
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(reponse, "$.id")).longValue();
    }

    private static String modification(String titre, long version) {
        return corps("\"" + titre + "\"", "4").replaceFirst("\\{", "{\"version\": " + version + ", ");
    }

    @Test
    void deuxPutSimultanesAvecLaMemeVersion() throws Exception {
        ExecutorService fils = Executors.newFixedThreadPool(2);
        try {
            for (int tour = 0; tour < TOURS; tour++) {
                long id = creer();
                CyclicBarrier depart = new CyclicBarrier(2);
                List<CompletableFuture<MvcResult>> envois = new ArrayList<>();
                for (String titre : List.of("A", "B")) {
                    envois.add(CompletableFuture.supplyAsync(() -> {
                        try {
                            depart.await(5, TimeUnit.SECONDS);
                            return mvc.perform(json(put("/api/recettes/" + id), modification(titre, 0))).andReturn();
                        } catch (Exception ex) {
                            throw new IllegalStateException(ex);
                        }
                    }, fils));
                }
                List<MvcResult> resultats = envois.stream().map(CompletableFuture::join).toList();
                List<Integer> statuts = resultats.stream().map(r -> r.getResponse().getStatus()).sorted().toList();
                assertThat(statuts).as("tour %d", tour).containsExactly(200, 409);

                MvcResult gagnant = resultats.stream().filter(r -> r.getResponse().getStatus() == 200).findFirst().orElseThrow();
                String enBase = mvc.perform(get("/api/recettes/" + id)).andReturn().getResponse().getContentAsString();
                assertThat((String) JsonPath.read(enBase, "$.titre"))
                        .isEqualTo(JsonPath.read(gagnant.getResponse().getContentAsString(), "$.titre"));
                assertThat((Integer) JsonPath.read(enBase, "$.version")).isEqualTo(1);
            }
        } finally {
            fils.shutdownNow();
        }
    }

    /**
     * Le cas que la vérification de version du service ne peut pas voir : les deux ont lu la version 0
     * avant que l'une n'écrive. La colonne version refuse la seconde écriture.
     */
    @Test
    void laColonneVersionRefuseUneEcritureSurUneLigneChangeeEntreTemps() throws Exception {
        long id = creer();
        RecetteSaisie saisie = ValidateurRecette.valider(new RecetteSaisie("Perdante", 2,
                List.of(new Ingredient(null, null, "Sel")), List.of(new Etape("Saler"))));

        assertThatThrownBy(() -> transactions.executeWithoutResult(statut -> {
            RecetteEntite lue = recettes.findById(id).orElseThrow(); // version 0
            CompletableFuture.runAsync(() -> service.modifier(id, new RecetteModification(
                    "Gagnante", 3, saisie.ingredients(), saisie.etapes(), 0L))).join();
            lue.remplacer(saisie, Instant.now());
            recettes.flush();
        })).isInstanceOf(OptimisticLockingFailureException.class);

        assertThat(service.lire(id).titre()).isEqualTo("Gagnante");
        assertThat(service.lire(id).version()).isEqualTo(1);
    }
}
