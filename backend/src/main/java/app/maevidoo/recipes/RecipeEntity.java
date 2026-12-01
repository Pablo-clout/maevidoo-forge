package app.maevidoo.recipes;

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
class RecipeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "title", length = 120, nullable = false)
    private String title;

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

    RecipeEntity(RecipeInput input, Instant maintenant) {
        this.createdAt = maintenant;
        replaceWith(input, maintenant);
    }

        /** Replaces all the content with an input already validated and cleaned. */
    final void replaceWith(RecipeInput input, Instant maintenant) {
        this.title = input.title();
        this.servings = input.servings();
        this.ingredients.clear();
        input.ingredients().forEach(i -> ingredients.add(new IngredientEntity(i.quantity(), i.unit(), i.name())));
        this.steps.clear();
        input.steps().forEach(e -> steps.add(new StepEntity(e.text())));
        this.editedAt = maintenant;
    }

    Long id() {
        return id;
    }

    long version() {
        return version;
    }

    Instant editedAt() {
        return editedAt;
    }

    Recipe versRecipe() {
        return new Recipe(id, title, servings,
                ingredients.stream().map(i -> new Ingredient(RecipeValidator.normaliser(i.quantity()), i.unit(), i.name())).toList(),
                steps.stream().map(e -> new Step(e.text())).toList(),
                version, createdAt, editedAt);
    }
}
