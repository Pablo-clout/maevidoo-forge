package app.maevidoo.commun;

import java.util.List;
import org.springframework.http.HttpStatus;

/** Saisie refusée : 400 {@code saisie_invalide} avec une erreur par champ fautif. Rien n'a été écrit. */
public class SaisieInvalideException extends ErreurApiException {

    private final transient List<ErreurChamp> erreurs;

    public SaisieInvalideException(List<ErreurChamp> erreurs) {
        super(HttpStatus.BAD_REQUEST, "saisie_invalide", "erreur.saisie_invalide.titre", "erreur.saisie_invalide.detail");
        this.erreurs = List.copyOf(erreurs);
    }

    public List<ErreurChamp> erreurs() {
        return erreurs;
    }
}
