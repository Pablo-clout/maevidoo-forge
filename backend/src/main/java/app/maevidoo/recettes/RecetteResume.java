package app.maevidoo.recettes;

import java.time.Instant;

/** Une ligne de la liste des recettes, sans ingrédients ni étapes. */
public record RecetteResume(Long id, String titre, int portions, Instant modifieeLe) {
}
