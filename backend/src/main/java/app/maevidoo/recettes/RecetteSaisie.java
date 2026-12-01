package app.maevidoo.recettes;

import java.util.List;

/** Corps d'une création ({@code POST /api/recettes}) ; les champs inconnus sont ignorés. */
public record RecetteSaisie(String titre, Integer portions, List<Ingredient> ingredients, List<Etape> etapes) {
}
