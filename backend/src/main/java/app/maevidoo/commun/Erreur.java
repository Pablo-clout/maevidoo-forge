package app.maevidoo.commun;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

/**
 * Corps de toute réponse d'erreur de l'API (RFC 9457, {@code application/problem+json}),
 * avec le {@code code} stable que les clients lisent et, pour un 400 de saisie, une erreur par champ fautif.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record Erreur(String type, String title, int status, String detail, String code, List<Champ> erreurs) {

    /** Une erreur sur un champ de la saisie : {@code champ} = chemin dans le JSON envoyé ({@code ingredients[2].nom}). */
    public record Champ(String champ, String code, String message) {
    }
}
