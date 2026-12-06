package app.maevidoo.recipes.service;

import static app.maevidoo.recipes.business.PhotoImageTest.image;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.nullValue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.asyncDispatch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import app.maevidoo.recipes.api.Ingredient;
import app.maevidoo.recipes.api.PhotoFormat;
import app.maevidoo.recipes.business.PhotoService;
import app.maevidoo.recipes.business.RawRecipeReading;
import app.maevidoo.recipes.business.RecipeErrorCode;
import app.maevidoo.recipes.business.RecipeReadingException;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.RequestBuilder;
import org.springframework.test.web.servlet.ResultActions;

/**
 * {@code POST /api/recipes/readings} with a fake reader (docs/api-recipes.md § Reading a recipe from a photo):
 * AC-1 (the draft), AC-3 (the file), AC-4 (the failures) of import-photo/T01; the choice of the reader
 * ({@code ?reader=}, AC-1 of import-photo/T03). Nothing is stored.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RecipeReadingApiTest {

    static final String READINGS = "/api/recipes/readings";

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    /** The default reader (Ollama). */
    @MockitoBean
    OllamaRecipeReader reader;

    @MockitoBean
    ClaudeRecipeReader claude;

    /**
     * The answer of the route as the client gets it: the reading runs off the request thread (it stops when the
     * client goes away), so MockMvc dispatches its result once it is there.
     */
    static ResultActions answered(MockMvc mvc, RequestBuilder request) throws Exception {
        ResultActions sent = mvc.perform(request);
        MvcResult started = sent.andReturn();
        return started.getRequest().isAsyncStarted() ? mvc.perform(asyncDispatch(started)) : sent;
    }

    ResultActions send(byte[] bytes) throws Exception {
        return answered(mvc, multipart(READINGS)
                .file(new MockMultipartFile("file", "page.jpg", MediaType.IMAGE_JPEG_VALUE, bytes)));
    }

    ResultActions send(byte[] bytes, String reader) throws Exception {
        return answered(mvc, multipart(READINGS).queryParam("reader", reader)
                .file(new MockMultipartFile("file", "page.jpg", MediaType.IMAGE_JPEG_VALUE, bytes)));
    }

    @Test
    void withoutReaderOllamaReads() throws Exception {
        readerAnswers(new RawRecipeReading("Tarte", null, null, null, null, null));
        send(image("jpg", 20, 20)).andExpect(status().isOk()).andExpect(jsonPath("$.title").value("Tarte"));
        verify(reader).read(any(), any());
        verifyNoInteractions(claude);
    }

    @Test
    void readerOllamaOrClaudeChoosesWhoReads() throws Exception {
        readerAnswers(new RawRecipeReading("Tarte", null, null, null, null, null));
        when(claude.read(any(), any())).thenReturn(new RawRecipeReading("Gâteau", null, null, null, null, null));
        send(image("jpg", 20, 20), "claude").andExpect(status().isOk()).andExpect(jsonPath("$.title").value("Gâteau"));
        verifyNoInteractions(reader);
        send(image("jpg", 20, 20), "ollama").andExpect(status().isOk()).andExpect(jsonPath("$.title").value("Tarte"));
    }

    @Test
    void anUnknownReaderIs400FormatOnReader() throws Exception {
        for (String unknown : List.of("gpt", "OLLAMA", "", " claude")) {
            send(image("jpg", 20, 20), unknown)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("invalid_input"))
                    .andExpect(jsonPath("$.errors.length()").value(1))
                    .andExpect(jsonPath("$.errors[0].field").value("reader"))
                    .andExpect(jsonPath("$.errors[0].code").value("format"))
                    .andExpect(jsonPath("$.errors[0].message")
                            .value("Le lecteur demandé doit être « ollama » ou « claude »."));
        }
        verifyNoInteractions(reader, claude);
    }

    @Test
    void aClaudeReadingFailsAsAnOllamaOneDoes() throws Exception {
        when(claude.read(any(), any())).thenThrow(new RecipeReadingException(RecipeErrorCode.READING_UNAVAILABLE));
        send(image("jpg", 20, 20), "claude")
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.code").value("reading_unavailable"));
    }

    private void readerAnswers(RawRecipeReading raw) {
        when(reader.read(any(), any())).thenReturn(raw);
    }

    private void readerFails(RecipeErrorCode code) {
        when(reader.read(any(), any())).thenThrow(new RecipeReadingException(code));
    }

    @Test
    void answersTheDraftReadWithinTheLimits() throws Exception {
        long recipesBefore = jdbc.queryForObject("select count(*) from recipe", Long.class);
        readerAnswers(new RawRecipeReading(" Tarte aux pommes ", new BigDecimal("6"), "dessert",
                List.of(new Ingredient(new BigDecimal("250.0"), "g", "farine"),
                        new Ingredient(new BigDecimal("0.33333"), " ", "sucre"),
                        new Ingredient(null, null, " ")),
                List.of("Mélanger.", " "), List.of("Rapide, Été")));
        byte[] photo = image("jpg", 60, 40);
        send(photo)
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.title").value("Tarte aux pommes"))
                .andExpect(jsonPath("$.servings").value(6))
                .andExpect(jsonPath("$.category").value("dessert"))
                .andExpect(jsonPath("$.ingredients.length()").value(2))
                .andExpect(jsonPath("$.ingredients[0].quantity").value(250))
                .andExpect(jsonPath("$.ingredients[0].unit").value("g"))
                .andExpect(jsonPath("$.ingredients[0].name").value("farine"))
                .andExpect(jsonPath("$.ingredients[1].quantity").value(0.333))
                .andExpect(jsonPath("$.ingredients[1].unit").value(nullValue()))
                .andExpect(jsonPath("$.steps.length()").value(1))
                .andExpect(jsonPath("$.steps[0].text").value("Mélanger."))
                .andExpect(jsonPath("$.tags[0]").value("rapide"))
                .andExpect(jsonPath("$.tags[1]").value("été"));
        verify(reader).read(eq(photo), eq(PhotoFormat.JPEG));
        assertThat(jdbc.queryForObject("select count(*) from recipe", Long.class)).isEqualTo(recipesBefore);
    }

    @Test
    void fieldsNotReadAreNullOrEmpty() throws Exception {
        readerAnswers(new RawRecipeReading(null, null, null, null, List.of("Cuire."), null));
        send(image("png", 20, 20))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value(nullValue()))
                .andExpect(jsonPath("$.servings").value(nullValue()))
                .andExpect(jsonPath("$.category").value(nullValue()))
                .andExpect(jsonPath("$.ingredients").isEmpty())
                .andExpect(jsonPath("$.tags").isEmpty());
    }

    @Test
    void noFilePartIsRequired() throws Exception {
        answered(mvc, multipart(READINGS))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("invalid_input"))
                .andExpect(jsonPath("$.errors[0].field").value("file"))
                .andExpect(jsonPath("$.errors[0].code").value("required"))
                .andExpect(jsonPath("$.errors[0].message").value("Choisissez une photo à envoyer."));
        verifyNoInteractions(reader);
    }

    @Test
    void anEmptyFileIsRequired() throws Exception {
        send(new byte[0]).andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors[0].code").value("required"));
    }

    @Test
    void aFileThatIsNotAReadableJpegOrPngIsFormat() throws Exception {
        send("%PDF-1.7 not an image".getBytes())
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("file"))
                .andExpect(jsonPath("$.errors[0].code").value("format"));
        verifyNoInteractions(reader);
    }

    @Test
    void aFileOverFiveMegabytesIsTooLong() throws Exception {
        send(new byte[PhotoService.MAX_BYTES + 1])
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("file"))
                .andExpect(jsonPath("$.errors[0].code").value("too_long"))
                .andExpect(jsonPath("$.errors[0].message").value("Le fichier envoyé ne doit pas dépasser 5 Mo."));
    }

    @Test
    void aPhotoWithoutRecipeIs422NoRecipeFound() throws Exception {
        readerAnswers(new RawRecipeReading(" ", null, "dessert", List.of(), List.of(), List.of("rapide")));
        send(image("jpg", 20, 20))
                .andExpect(status().isUnprocessableContent())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("no_recipe_found"))
                .andExpect(jsonPath("$.status").value(422))
                .andExpect(jsonPath("$.title").value("Aucune recette lue"));
    }

    @Test
    void aFailedReadingIs502ReadingFailed() throws Exception {
        readerFails(RecipeErrorCode.READING_FAILED);
        send(image("jpg", 20, 20))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.code").value("reading_failed"))
                .andExpect(jsonPath("$.title").value("Lecture impossible"));
    }

    @Test
    void aReaderWithoutKeyIs503ReadingUnavailable() throws Exception {
        readerFails(RecipeErrorCode.READING_UNAVAILABLE);
        send(image("jpg", 20, 20))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.code").value("reading_unavailable"))
                .andExpect(jsonPath("$.title").value("Lecture indisponible"));
    }
}
