package app.maevidoo.recettes;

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

/** Une recette en base ; ingrédients et étapes gardent leur ordre par la colonne {@code position}. */
@Entity
@Table(name = "recette")
class RecetteEntite {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "titre", length = 120, nullable = false)
    private String titre;

    @Column(name = "portions", nullable = false)
    private int portions;

    /** Verrou optimiste : Hibernate l'incrémente et refuse d'écrire une ligne changée entre-temps. */
    @Version
    @Column(name = "version", nullable = false)
    private long version;

    @Column(name = "creee_le", nullable = false)
    private Instant creeeLe;

    @Column(name = "modifiee_le", nullable = false)
    private Instant modifieeLe;

    @ElementCollection
    @CollectionTable(name = "recette_ingredient", joinColumns = @JoinColumn(name = "recette_id"))
    @OrderColumn(name = "position")
    private List<IngredientEntite> ingredients = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "recette_etape", joinColumns = @JoinColumn(name = "recette_id"))
    @OrderColumn(name = "position")
    private List<EtapeEntite> etapes = new ArrayList<>();

    protected RecetteEntite() {
        // pour JPA
    }

    RecetteEntite(RecetteSaisie saisie, Instant maintenant) {
        this.creeeLe = maintenant;
        remplacer(saisie, maintenant);
    }

    /** Remplace tout le contenu par une saisie déjà validée et nettoyée. */
    final void remplacer(RecetteSaisie saisie, Instant maintenant) {
        this.titre = saisie.titre();
        this.portions = saisie.portions();
        this.ingredients.clear();
        saisie.ingredients().forEach(i -> ingredients.add(new IngredientEntite(i.quantite(), i.unite(), i.nom())));
        this.etapes.clear();
        saisie.etapes().forEach(e -> etapes.add(new EtapeEntite(e.texte())));
        this.modifieeLe = maintenant;
    }

    Long id() {
        return id;
    }

    long version() {
        return version;
    }

    Instant modifieeLe() {
        return modifieeLe;
    }

    Recette versRecette() {
        return new Recette(id, titre, portions,
                ingredients.stream().map(i -> new Ingredient(ValidateurRecette.normaliser(i.quantite()), i.unite(), i.nom())).toList(),
                etapes.stream().map(e -> new Etape(e.texte())).toList(),
                version, creeeLe, modifieeLe);
    }
}
