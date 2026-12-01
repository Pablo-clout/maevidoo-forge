package app.maevidoo.recettes;

import java.time.Instant;
import java.util.List;

/** Une recette complète telle que l'API la rend ; ingrédients et étapes dans l'ordre de saisie. */
public record Recette(Long id, String titre, int portions, List<Ingredient> ingredients, List<Etape> etapes,
        long version, Instant creeeLe, Instant modifieeLe) {
}
