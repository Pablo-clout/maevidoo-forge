package app.maevidoo.commun;

import org.springframework.http.HttpStatus;

/**
 * La {@code version} envoyée n'est plus celle en base (verrou optimiste) : 409 {@code version_perimee},
 * rien n'est modifié. À lancer quand une modification porte une version dépassée.
 */
public class VersionPerimeeException extends ErreurApiException {

    public VersionPerimeeException() {
        super(HttpStatus.CONFLICT, "version_perimee", "erreur.version_perimee.titre", "erreur.version_perimee.detail");
    }
}
