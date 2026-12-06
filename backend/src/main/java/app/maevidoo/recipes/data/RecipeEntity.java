package app.maevidoo.recipes.data;

import app.maevidoo.recipes.api.RecipeCategory;
import app.maevidoo.recipes.api.RecipeInput;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.hibernate.annotations.BatchSize;

/**
 * A recipe in the database; ingredients, steps and tags keep their order through the {@code position} column.
 */
@Entity
@Table(name = "recipe")
public class RecipeEntity {

    /** Attribute names, for the queries built in {@link RecipeSpecifications}. */
    static final String TAGS = "tags";
    static final String TAG_NAME = "name";
    static final String SEARCH_TEXT = "searchText";
    static final String TITLE_SORT_KEY = "titleSortKey";
    static final String ID = "id";

    static final String CATEGORY = "category";
    /** Length of the {@code recipe.category} column. */
    public static final int CATEGORY_LENGTH = 20;
    /** Length of the {@code recipe_tag.name} column. */
    public static final int TAG_LENGTH = 30;
    /** At most one page of the list (the API caps a page at 100). */
    private static final int BATCH_SIZE = 100;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "title", length = 120, nullable = false)
    private String title;

    /** {@link TitleSortKey} of the title, kept in step with it: the list is sorted and paged on it. */
    @Column(name = "title_sort_key", length = TitleSortKey.MAX_LENGTH, nullable = false)
    private String titleSortKey;

    /** {@link SearchText} of the title, ingredients and tags, kept in step with them: the search filters on it. */
    @Column(name = "search_text", length = SearchText.MAX_LENGTH, nullable = false)
    private String searchText;

    @Column(name = "servings", nullable = false)
    private int servings;

    /** Stored by name ({@code DESSERT}); the JSON code is {@link RecipeCategory#code()}. */
    @Enumerated(EnumType.STRING)
    @Column(name = "category", length = CATEGORY_LENGTH, nullable = false)
    private RecipeCategory category;

    /** Optimistic lock: Hibernate increments it and refuses to write a row changed in the meantime. */
    @Version
    @Column(name = "version", nullable = false)
    private long version;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "edited_at", nullable = false)
    private Instant editedAt;

    /** The {@code Idempotency-Key} the recipe was created with, or null; unique (a key creates one recipe). */
    @Column(name = "creation_key", unique = true, updatable = false)
    private UUID creationKey;

    @ElementCollection
    @CollectionTable(name = "recipe_ingredient", joinColumns = @JoinColumn(name = "recipe_id"))
    @OrderColumn(name = "position")
    private List<IngredientEntity> ingredients = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "recipe_step", joinColumns = @JoinColumn(name = "recipe_id"))
    @OrderColumn(name = "position")
    private List<StepEntity> steps = new ArrayList<>();

    /** Batch-loaded: the tags of a whole page of the list come in one query, not one per recipe. */
    @ElementCollection
    @CollectionTable(name = "recipe_tag", joinColumns = @JoinColumn(name = "recipe_id"))
    @OrderColumn(name = "position")
    @BatchSize(size = BATCH_SIZE)
    private List<TagEntity> tags = new ArrayList<>();

    protected RecipeEntity() {
        // for JPA
    }

    /** A new recipe; {@code creationKey}: the {@code Idempotency-Key} it is created with, or null. */
    public RecipeEntity(RecipeInput input, Instant now, UUID creationKey) {
        this.createdAt = now;
        this.creationKey = creationKey;
        replaceWith(input, now);
    }

    /** Replaces all the content with an input already validated and cleaned. */
    public final void replaceWith(RecipeInput input, Instant now) {
        this.title = input.title();
        this.titleSortKey = TitleSortKey.of(input.title());
        this.servings = input.servings();
        this.category = RecipeCategory.fromCode(input.category()).orElseThrow();
        this.ingredients.clear();
        input.ingredients().forEach(i -> ingredients.add(new IngredientEntity(i.quantity(), i.unit(), i.name())));
        this.steps.clear();
        input.steps().forEach(s -> steps.add(new StepEntity(s.text())));
        this.tags.clear();
        input.tags().forEach(t -> tags.add(TagEntity.of(t)));
        this.searchText = SearchText.of(input.title(),
                input.ingredients().stream().map(i -> i.name()).toList(), input.tags());
        this.editedAt = now;
    }

    public Long id() {
        return id;
    }

    public String title() {
        return title;
    }

    public int servings() {
        return servings;
    }

    public RecipeCategory category() {
        return category;
    }

    public long version() {
        return version;
    }

    public Instant createdAt() {
        return createdAt;
    }

    public Instant editedAt() {
        return editedAt;
    }

    public List<IngredientEntity> ingredients() {
        return List.copyOf(ingredients);
    }

    public List<StepEntity> steps() {
        return List.copyOf(steps);
    }

    public List<String> tags() {
        return tags.stream().map(TagEntity::name).toList();
    }
}
