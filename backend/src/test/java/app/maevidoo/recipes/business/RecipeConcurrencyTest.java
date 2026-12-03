package app.maevidoo.recipes.business;

import static app.maevidoo.recipes.service.RecipeApiTest.body;
import static app.maevidoo.recipes.service.RecipeApiTest.json;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import app.maevidoo.recipes.api.Ingredient;
import app.maevidoo.recipes.api.RecipeEdit;
import app.maevidoo.recipes.api.RecipeInput;
import app.maevidoo.recipes.api.Step;
import app.maevidoo.recipes.data.RecipeEntity;
import app.maevidoo.recipes.data.RecipeRepository;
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

/** AC-4: two edits with the same version — only one goes through, the other gets 409. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RecipeConcurrencyTest {

    private static final int ROUNDS = 20;

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    RecipeRepository recipes;

    @Autowired
    RecipeService service;

    @Autowired
    TransactionTemplate transactions;

    @BeforeEach
    void emptyDatabase() {
        jdbc.update("delete from recipe");
    }

    private long create() throws Exception {
        String response = mvc.perform(json(post("/api/recipes"), body("\"Tarte\"", "4")))
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(response, "$.id")).longValue();
    }

    private static String edit(String title, long version) {
        return body("\"" + title + "\"", "4").replaceFirst("\\{", "{\"version\": " + version + ", ");
    }

    @Test
    void twoSimultaneousPutsWithTheSameVersion() throws Exception {
        ExecutorService threads = Executors.newFixedThreadPool(2);
        try {
            for (int round = 0; round < ROUNDS; round++) {
                long id = create();
                CyclicBarrier start = new CyclicBarrier(2);
                List<CompletableFuture<MvcResult>> sends = new ArrayList<>();
                for (String title : List.of("A", "B")) {
                    sends.add(CompletableFuture.supplyAsync(() -> {
                        try {
                            start.await(5, TimeUnit.SECONDS);
                            return mvc.perform(json(put("/api/recipes/" + id), edit(title, 0))).andReturn();
                        } catch (Exception ex) {
                            throw new IllegalStateException(ex);
                        }
                    }, threads));
                }
                List<MvcResult> results = sends.stream().map(CompletableFuture::join).toList();
                List<Integer> statuses = results.stream().map(r -> r.getResponse().getStatus()).sorted().toList();
                assertThat(statuses).as("round %d", round).containsExactly(200, 409);

                MvcResult winner = results.stream().filter(r -> r.getResponse().getStatus() == 200).findFirst().orElseThrow();
                String stored = mvc.perform(get("/api/recipes/" + id)).andReturn().getResponse().getContentAsString();
                assertThat((String) JsonPath.read(stored, "$.title"))
                        .isEqualTo(JsonPath.read(winner.getResponse().getContentAsString(), "$.title"));
                assertThat((Integer) JsonPath.read(stored, "$.version")).isEqualTo(1);
            }
        } finally {
            threads.shutdownNow();
        }
    }

    /**
     * The case the version check of the service cannot see: both read version 0
     * before one of them writes. The version column refuses the second write.
     */
    @Test
    void versionColumnRefusesAWriteOnARowChangedInTheMeantime() throws Exception {
        long id = create();
        RecipeInput input = RecipeValidator.validate(new RecipeInput("Loser", 2, "main",
                List.of(new Ingredient(null, null, "Sel")), List.of(new Step("Saler")), List.of("rapide")));

        assertThatThrownBy(() -> transactions.executeWithoutResult(status -> {
            RecipeEntity read = recipes.findById(id).orElseThrow(); // version 0
            CompletableFuture.runAsync(() -> service.edit(id, new RecipeEdit(
                    "Winner", 3, "dessert", input.ingredients(), input.steps(), List.of(), 0L))).join();
            read.replaceWith(input, Instant.now());
            recipes.flush();
        })).isInstanceOf(OptimisticLockingFailureException.class);

        assertThat(service.read(id).title()).isEqualTo("Winner");
        assertThat(service.read(id).version()).isEqualTo(1);
    }
}
