package app.maevidoo.commun;

import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.MessageSource;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import tools.jackson.core.JacksonException;
import tools.jackson.core.exc.InputCoercionException;
import tools.jackson.core.exc.StreamReadException;

/**
 * Traduit tout échec en réponse {@link Erreur} : jamais de trace de pile ni de nom de classe,
 * textes lus dans {@code messages.properties} par leur clé.
 */
@RestControllerAdvice
class GestionnaireErreurs {

    private static final Logger LOG = LoggerFactory.getLogger(GestionnaireErreurs.class);
    private static final String TYPE = "about:blank";

    private final MessageSource messages;

    GestionnaireErreurs(MessageSource messages) {
        this.messages = messages;
    }

    @ExceptionHandler(ErreurApiException.class)
    ResponseEntity<Erreur> erreurApi(ErreurApiException ex) {
        List<ErreurChamp> champs = ex instanceof SaisieInvalideException saisie ? saisie.erreurs() : null;
        return reponse(ex.statut(), ex.code(), ex.cleTitre(), ex.cleDetail(), champs);
    }

    /** Deux modifications avec la même version : la seconde échoue au moment d'écrire (colonne version). */
    @ExceptionHandler(OptimisticLockingFailureException.class)
    ResponseEntity<Erreur> versionPerimee(OptimisticLockingFailureException ex) {
        return erreurApi(new VersionPerimeeException());
    }

    /**
     * Corps illisible. Une valeur du mauvais type ({@code "portions": 2.5}) devient une erreur
     * {@code format} sur ce champ ; un JSON cassé ou absent, {@code requete_illisible}.
     */
    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<Erreur> illisible(HttpMessageNotReadableException ex) {
        String champ = champFautif(ex.getCause());
        if (champ != null) {
            return reponse(HttpStatus.BAD_REQUEST, "saisie_invalide", "erreur.saisie_invalide.titre",
                    "erreur.saisie_invalide.detail",
                    List.of(ErreurChamp.de(champ, CodeChamp.FORMAT, "erreur.champ.format")));
        }
        return reponse(HttpStatus.BAD_REQUEST, "requete_illisible", "erreur.requete_illisible.titre",
                "erreur.requete_illisible.detail", null);
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<Erreur> inattendue(Exception ex) {
        // Erreurs du cadre web (route inconnue, méthode ou type de contenu refusés) : leur statut 4xx est gardé.
        if (ex instanceof ErrorResponse cadre && cadre.getStatusCode().is4xxClientError()) {
            return reponse(cadre.getStatusCode(), "requete_illisible", "erreur.requete_illisible.titre",
                    "erreur.requete_illisible.detail", null);
        }
        LOG.error("Erreur inattendue", ex);
        return reponse(HttpStatus.INTERNAL_SERVER_ERROR, "erreur_interne", "erreur.erreur_interne.titre",
                "erreur.erreur_interne.detail", null);
    }

    /** Chemin JSON de la valeur de mauvais type ({@code ingredients[2].quantite}), ou null si le JSON est cassé. */
    private static String champFautif(Throwable cause) {
        if (!(cause instanceof JacksonException jackson) || jackson.getPath().isEmpty()) {
            return null;
        }
        if (cause instanceof StreamReadException && !(cause instanceof InputCoercionException)) {
            return null;
        }
        StringBuilder chemin = new StringBuilder();
        for (JacksonException.Reference ref : jackson.getPath()) {
            if (ref.getPropertyName() != null) {
                if (!chemin.isEmpty()) {
                    chemin.append('.');
                }
                chemin.append(ref.getPropertyName());
            } else if (ref.getIndex() >= 0) {
                chemin.append('[').append(ref.getIndex()).append(']');
            }
        }
        return chemin.isEmpty() ? null : chemin.toString();
    }

    private ResponseEntity<Erreur> reponse(HttpStatusCode statut, String code, String cleTitre, String cleDetail,
            List<ErreurChamp> champs) {
        List<Erreur.Champ> erreurs = champs == null ? null : champs.stream()
                .map(c -> new Erreur.Champ(c.champ(), c.code().valeur(), texte(c.cleMessage(), c.arguments().toArray())))
                .toList();
        Erreur corps = new Erreur(TYPE, texte(cleTitre), statut.value(), texte(cleDetail), code, erreurs);
        return ResponseEntity.status(statut).contentType(MediaType.APPLICATION_PROBLEM_JSON).body(corps);
    }

    private String texte(String cle, Object... arguments) {
        return messages.getMessage(cle, arguments, LocaleContextHolder.getLocale());
    }
}
