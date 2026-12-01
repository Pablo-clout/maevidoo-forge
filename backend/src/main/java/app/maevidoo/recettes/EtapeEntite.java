package app.maevidoo.recettes;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/** Ligne de {@code recette_etape}. */
@Embeddable
record EtapeEntite(@Column(name = "texte", length = 2000, nullable = false) String texte) {
}
