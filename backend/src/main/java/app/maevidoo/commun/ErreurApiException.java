package app.maevidoo.commun;

import org.springframework.http.HttpStatus;

/**
 * Échec attendu d'un cas d'usage, rendu tel quel au client par {@link GestionnaireErreurs} :
 * statut HTTP, {@code code} stable, et les clés de {@code messages.properties} du titre et du détail.
 * Une zone l'étend pour ses propres échecs (par exemple « recette introuvable »).
 */
public class ErreurApiException extends RuntimeException {

    private final HttpStatus statut;
    private final String code;
    private final String cleTitre;
    private final String cleDetail;

    protected ErreurApiException(HttpStatus statut, String code, String cleTitre, String cleDetail) {
        super(code);
        this.statut = statut;
        this.code = code;
        this.cleTitre = cleTitre;
        this.cleDetail = cleDetail;
    }

    public HttpStatus statut() {
        return statut;
    }

    public String code() {
        return code;
    }

    public String cleTitre() {
        return cleTitre;
    }

    public String cleDetail() {
        return cleDetail;
    }
}
