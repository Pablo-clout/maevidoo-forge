package app.maevidoo.recettes;

import java.util.List;

/** Corps d'une modification ({@code PUT /api/recettes/{id}}) : la saisie et la {@code version} lue. */
public record RecetteModification(String titre, Integer portions, List<Ingredient> ingredients, List<Etape> etapes,
        Long version) {

    /** La saisie sans la version, pour la valider comme une création. */
    RecetteSaisie saisie() {
        return new RecetteSaisie(titre, portions, ingredients, etapes);
    }
}
