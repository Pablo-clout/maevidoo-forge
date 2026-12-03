package app.maevidoo.recipes.data;

import app.maevidoo.recipes.api.RecipeInput;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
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

/** A recipe in the database; ingredients and steps keep their order through the {@code position} column. */
@Entity
@Table(name = "recipe")
public class RecipeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "title", length = 120, nullable = false)
    private String title;

    /** {@link TitleSortKey} of the title, kept in step with it: the list is sorted and paged on it. */
    @Column(name = "title_sort_key", length = TitleSortKey.MAX_LENGTH, nullable = false)
    private String titleSortKey;

    @Column(name = "servings", nullable = false)
    private int servings;

    /** Optimistic lock: Hibernate increments it and refuses to write a row changed in the meantime. */
    @Version
    @Column(name = "version", nullable = false)
    private long version;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "edited_at", nullable = false)
    private Instant editedAt;

    @ElementCollection
    @CollectionTable(name = "recipe_ingredient", joinColumns = @JoinColumn(name = "recipe_id"))
    @OrderColumn(name = "position")
    private List<IngredientEntity> ingredients = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "recipe_step", joinColumns = @JoinColumn(name = "recipe_id"))
    @OrderColumn(name = "position")
    private List<StepEntity> steps = new ArrayList<>();

    protected RecipeEntity() {
        // for JPA
    }

    public RecipeEntity(RecipeInput input, Instant now) {
        this.createdAt = now;
        replaceWith(input, now);
    }

    /** Replaces all the content with an input already validated and cleaned. */
    public final void replaceWith(RecipeInput input, Instant now) {
        this.title = input.title();
        this.titleSortKey = TitleSortKey.of(input.title());
        this.servings = input.servings();
        this.ingredients.clear();
        input.ingredients().forEach(i -> ingredients.add(new IngredientEntity(i.quantity(), i.unit(), i.name())));
        this.steps.clear();
        input.steps().forEach(s -> steps.add(new StepEntity(s.text())));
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
}
