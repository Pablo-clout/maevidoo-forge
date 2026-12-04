package app.maevidoo.recipes.service;

import static app.maevidoo.recipes.business.PhotoImageTest.image;
import static app.maevidoo.recipes.business.PhotoImageTest.size;
import static app.maevidoo.recipes.service.RecipeApiTest.body;
import static app.maevidoo.recipes.service.RecipeApiTest.json;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import app.maevidoo.recipes.business.PhotoService;
import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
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
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.RequestBuilder;
import org.springframework.test.web.servlet.ResultActions;

/** The photos of a recipe (docs/api-recipes.md § Photos of a recipe): AC-1 to AC-5 of photos/T01. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RecipePhotoApiTest {

    private static final String CACHE_CONTROL = "private, max-age=31536000, immutable";

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @BeforeEach
    void emptyDatabase() {
        jdbc.update("delete from recipe");
    }

    long createRecipe(String title) throws Exception {
        MvcResult result = mvc.perform(json(post("/api/recipes"), body("\"" + title + "\"", "4")))
                .andExpect(status().isCreated()).andReturn();
        return ((Number) JsonPath.read(result.getResponse().getContentAsString(), "$.id")).longValue();
    }

    static String photos(long recipeId) {
        return "/api/recipes/" + recipeId + "/photos";
    }

    ResultActions upload(long recipeId, byte[] bytes) throws Exception {
        return mvc.perform(multipart(photos(recipeId))
                .file(new MockMultipartFile("file", "photo.jpg", MediaType.IMAGE_JPEG_VALUE, bytes)));
    }

    /** Adds a photo and returns its id (the last of the list). */
    long addPhoto(long recipeId, byte[] bytes) throws Exception {
        String response = upload(recipeId, bytes).andExpect(status().isCreated()).andReturn().getResponse()
                .getContentAsString();
        List<Number> ids = JsonPath.read(response, "$.photos[*].id");
        return ids.getLast().longValue();
    }

    List<Integer> photoIds(long recipeId) throws Exception {
        return JsonPath.read(mvc.perform(get("/api/recipes/" + recipeId)).andReturn().getResponse()
                .getContentAsString(), "$.photos[*].id");
    }

    private static Integer[] ids(long... ids) {
        return Arrays.stream(ids).mapToObj(id -> (int) id).toArray(Integer[]::new);
    }

    private static final String TOO_LONG_MESSAGE = "Le fichier envoyé ne doit pas dépasser 5 Mo.";

    private ResultActions expectFieldError(ResultActions actions, String field, String code) throws Exception {
        return actions.andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("invalid_input"))
                .andExpect(jsonPath("$.errors", hasSize(1)))
                .andExpect(jsonPath("$.errors[0].field").value(field))
                .andExpect(jsonPath("$.errors[0].code").value(code))
                .andExpect(jsonPath("$.errors[0].message").isNotEmpty());
    }

    /** A valid JPEG padded with zeros after its end to exactly {@code length} bytes. */
    private static byte[] jpegOfLength(int length) {
        byte[] jpeg = image("jpg", 64, 48);
        return Arrays.copyOf(jpeg, length);
    }

    // AC-1
    @Test
    void uploadKeepsJpegAndPngTheNewOneLast() throws Exception {
        long recipe = createRecipe("Tarte");
        byte[] jpeg = image("jpg", 1600, 900);
        byte[] png = image("png", 300, 600);

        String first = upload(recipe, jpeg)
                .andExpect(status().isCreated())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.photos", hasSize(1)))
                .andReturn().getResponse().getContentAsString();
        long jpegId = ((Number) JsonPath.read(first, "$.photos[0].id")).longValue();
        // The declared name and type do not matter: the content says PNG.
        long pngId = addPhoto(recipe, png);
        assertThat(pngId).isGreaterThan(jpegId);
        assertThat(photoIds(recipe)).containsExactly(ids(jpegId, pngId));

        mvc.perform(get(photos(recipe) + "/" + jpegId).param("size", "full"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "image/jpeg"))
                .andExpect(header().string("Cache-Control", CACHE_CONTROL))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(content().bytes(jpeg));
        mvc.perform(get(photos(recipe) + "/" + pngId))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "image/png"))
                .andExpect(content().bytes(png));

        byte[] jpegThumbnail = mvc.perform(get(photos(recipe) + "/" + jpegId).param("size", "thumbnail"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "image/jpeg"))
                .andExpect(header().string("Cache-Control", CACHE_CONTROL))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andReturn().getResponse().getContentAsByteArray();
        assertThat(size(jpegThumbnail)).containsExactly(320, 180);
        byte[] pngThumbnail = mvc.perform(get(photos(recipe) + "/" + pngId).param("size", "thumbnail"))
                .andExpect(header().string("Content-Type", "image/jpeg"))
                .andReturn().getResponse().getContentAsByteArray();
        assertThat(pngThumbnail[0]).isEqualTo((byte) 0xFF);
        assertThat(size(pngThumbnail)).containsExactly(160, 320);
    }

    @Test
    void aPhotoOfExactlyFiveMegabytesIsKept() throws Exception {
        long recipe = createRecipe("Tarte");
        assertThat(PhotoService.MAX_BYTES).isEqualTo(5_242_880);
        upload(recipe, jpegOfLength(PhotoService.MAX_BYTES)).andExpect(status().isCreated());
    }

    // AC-2
    @Test
    void missingOrEmptyFileIsRequired() throws Exception {
        long recipe = createRecipe("Tarte");
        expectFieldError(upload(recipe, new byte[0]), "file", "required");
        expectFieldError(mvc.perform(multipart(photos(recipe))
                .file(new MockMultipartFile("other", "photo.jpg", MediaType.IMAGE_JPEG_VALUE, image("jpg", 10, 10)))),
                "file", "required");
        expectFieldError(mvc.perform(multipart(photos(recipe)).param("file", "text")), "file", "required");
        expectFieldError(mvc.perform(post(photos(recipe))), "file", "required");
        expectFieldError(mvc.perform(json(post(photos(recipe)), "{}")), "file", "required");
        assertThat(photoIds(recipe)).isEmpty();
    }

    @Test
    void notAJpegNorAPngOrUndecodableIsFormat() throws Exception {
        long recipe = createRecipe("Tarte");
        byte[] jpeg = image("jpg", 400, 300);
        byte[] jpegStartThenText = Arrays.copyOf(jpeg, 200);
        System.arraycopy("garbage".repeat(20).getBytes(StandardCharsets.UTF_8), 0, jpegStartThenText, 3, 140);
        for (byte[] bytes : List.of(image("gif", 10, 10), "not an image".getBytes(StandardCharsets.UTF_8),
                jpegStartThenText, Arrays.copyOf(jpeg, jpeg.length / 2))) {
            expectFieldError(upload(recipe, bytes), "file", "format");
        }
        assertThat(photoIds(recipe)).isEmpty();
    }

    @Test
    void overFiveMegabytesIsTooLong() throws Exception {
        long recipe = createRecipe("Tarte");
        expectFieldError(upload(recipe, jpegOfLength(PhotoService.MAX_BYTES + 1)), "file", "too_long")
                .andExpect(jsonPath("$.errors[0].message").value(TOO_LONG_MESSAGE));
        assertThat(photoIds(recipe)).isEmpty();
    }

    @Test
    void theEleventhPhotoIsRefused() throws Exception {
        long recipe = createRecipe("Tarte");
        byte[] jpeg = image("jpg", 40, 30);
        List<Integer> added = new ArrayList<>();
        for (int i = 0; i < PhotoService.MAX_PHOTOS; i++) {
            added.add((int) addPhoto(recipe, jpeg));
        }
        expectFieldError(upload(recipe, jpeg), "photos", "list_too_long");
        assertThat(photoIds(recipe)).isEqualTo(added);
    }

    @ParameterizedTest
    @ValueSource(strings = {"999999", "abc", "-1", "99999999999999999999999"})
    void unknownRecipeGives404RecipeNotFoundOnEveryPhotoRoute(String id) throws Exception {
        String path = "/api/recipes/" + id + "/photos";
        for (RequestBuilder request : new RequestBuilder[] {
                multipart(path).file(new MockMultipartFile("file", image("jpg", 10, 10))),
                get(path + "/1"), get(path + "/1").param("size", "thumbnail"), put(path + "/1/cover"),
                delete(path + "/1"), get(path + "/abc")}) {
            mvc.perform(request)
                    .andExpect(status().isNotFound())
                    .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                    .andExpect(jsonPath("$.code").value("recipe_not_found"));
        }
    }

    // AC-3
    @Test
    void unknownPhotoOrAnotherRecipesGives404PhotoNotFound() throws Exception {
        long recipe = createRecipe("Tarte");
        long other = createRecipe("Gâteau");
        long otherPhoto = addPhoto(other, image("jpg", 10, 10));
        for (String photo : new String[] {String.valueOf(otherPhoto), "999999", "abc", "-1", "1.5"}) {
            String path = photos(recipe) + "/" + photo;
            for (RequestBuilder request : new RequestBuilder[] {
                    get(path), get(path).param("size", "thumbnail"), put(path + "/cover"), delete(path),
                    get(path).accept(MediaType.IMAGE_JPEG)}) {
                mvc.perform(request)
                        .andExpect(status().isNotFound())
                        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                        .andExpect(jsonPath("$.code").value("photo_not_found"))
                        .andExpect(jsonPath("$.title").value("Photo introuvable"));
            }
        }
        assertThat(photoIds(other)).containsExactly(ids(otherPhoto));
    }

    @ParameterizedTest
    @ValueSource(strings = {"large", "", "FULL", "Thumbnail"})
    void unknownSizeGives400FormatOnSize(String size) throws Exception {
        long recipe = createRecipe("Tarte");
        long photo = addPhoto(recipe, image("jpg", 10, 10));
        expectFieldError(mvc.perform(get(photos(recipe) + "/" + photo).param("size", size)), "size", "format");
    }

    // AC-4
    @Test
    void coverMovesThePhotoFirstAndDeleteMakesTheNextOneCoverNeitherTouchingTheRecipe() throws Exception {
        long recipe = createRecipe("Tarte");
        String before = mvc.perform(get("/api/recipes/" + recipe)).andReturn().getResponse().getContentAsString();
        byte[] jpeg = image("jpg", 20, 20);
        long a = addPhoto(recipe, jpeg);
        long b = addPhoto(recipe, jpeg);
        long c = addPhoto(recipe, jpeg);

        mvc.perform(put(photos(recipe) + "/" + c + "/cover"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.photos[*].id").value(contains(ids(c, a, b))));
        mvc.perform(put(photos(recipe) + "/" + b + "/cover"))
                .andExpect(jsonPath("$.photos[*].id").value(contains(ids(b, c, a))));
        mvc.perform(put(photos(recipe) + "/" + b + "/cover"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.photos[*].id").value(contains(ids(b, c, a))));
        long d = addPhoto(recipe, jpeg);
        assertThat(photoIds(recipe)).containsExactly(ids(b, c, a, d));

        mvc.perform(delete(photos(recipe) + "/" + b))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.photos[*].id").value(contains(ids(c, a, d))));
        mvc.perform(delete(photos(recipe) + "/" + a))
                .andExpect(jsonPath("$.photos[*].id").value(contains(ids(c, d))));
        mvc.perform(get(photos(recipe) + "/" + a)).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("photo_not_found"));
        mvc.perform(delete(photos(recipe) + "/" + c)).andExpect(jsonPath("$.photos[*].id").value(contains(ids(d))));
        mvc.perform(delete(photos(recipe) + "/" + d))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.photos").isEmpty());

        String after = mvc.perform(get("/api/recipes/" + recipe)).andReturn().getResponse().getContentAsString();
        assertThat((Integer) JsonPath.read(after, "$.version")).isZero();
        assertThat((String) JsonPath.read(after, "$.editedAt")).isEqualTo(JsonPath.read(before, "$.editedAt"));
        // The recipe can still be edited with the version read before the photos changed.
        String edit = body("\"Tarte fine\"", "4").replaceFirst("\\{", "{\"version\": 0, ");
        mvc.perform(json(put("/api/recipes/" + recipe), edit)).andExpect(status().isOk());
    }

    // AC-5
    @Test
    void recipeCarriesItsPhotosCoverFirstAndTheListItsCover() throws Exception {
        long withPhotos = createRecipe("Abricot");
        long without = createRecipe("Banane");
        byte[] jpeg = image("jpg", 20, 20);
        long first = addPhoto(withPhotos, jpeg);
        long second = addPhoto(withPhotos, jpeg);

        mvc.perform(get("/api/recipes/" + without)).andExpect(jsonPath("$.photos").isArray())
                .andExpect(jsonPath("$.photos").isEmpty());
        mvc.perform(get("/api/recipes/" + withPhotos))
                .andExpect(jsonPath("$.photos[*].id").value(contains(ids(first, second))));
        String list = mvc.perform(get("/api/recipes"))
                .andExpect(jsonPath("$.items[*].id").value(contains(ids(withPhotos, without))))
                .andExpect(jsonPath("$.items[0].coverPhotoId").value((int) first))
                .andReturn().getResponse().getContentAsString();
        assertThat(list).contains("\"coverPhotoId\":null");

        mvc.perform(put(photos(withPhotos) + "/" + second + "/cover")).andExpect(status().isOk());
        mvc.perform(get("/api/recipes")).andExpect(jsonPath("$.items[0].coverPhotoId").value((int) second));
        String edit = body("\"Abricots\"", "4").replaceFirst("\\{", "{\"version\": 0, ");
        mvc.perform(json(put("/api/recipes/" + withPhotos), edit))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.photos[*].id").value(contains(ids(second, first))));
    }

    @Test
    void createdRecipeHasNoPhoto() throws Exception {
        mvc.perform(json(post("/api/recipes"), body("\"Tarte\"", "4")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.photos").isArray())
                .andExpect(jsonPath("$.photos").isEmpty());
    }

    @Test
    void deletingTheRecipeDeletesItsPhotos() throws Exception {
        long recipe = createRecipe("Tarte");
        long other = createRecipe("Gâteau");
        long photo = addPhoto(recipe, image("jpg", 20, 20));
        long kept = addPhoto(other, image("jpg", 20, 20));
        mvc.perform(delete("/api/recipes/" + recipe)).andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("select count(*) from recipe_photo where recipe_id = ?", Long.class, recipe))
                .isZero();
        mvc.perform(get(photos(recipe) + "/" + photo)).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("recipe_not_found"));
        assertThat(photoIds(other)).containsExactly(ids(kept));
    }
}
