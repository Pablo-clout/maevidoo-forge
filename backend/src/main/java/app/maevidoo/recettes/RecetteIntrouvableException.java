package app.maevidoo.recettes;

import app.maevidoo.commun.ErreurApiException;
import org.springframework.http.HttpStatus;

/** Aucune recette avec cet id (inconnu, supprimé ou non numérique) : 404 {@code recette_introuvable}. */
class RecetteIntrouvableException extends ErreurApiException {

    RecetteIntrouvableException() {
        super(HttpStatus.NOT_FOUND, "recette_introuvable", "erreur.recette_introuvable.titre",
                "erreur.recette_introuvable.detail");
    }
}
