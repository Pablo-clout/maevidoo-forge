package app.maevidoo.commun;

import java.util.List;

/**
 * Une erreur de champ trouvée par une validation : le chemin du champ, son code et la clé de
 * {@code messages.properties} du message (avec ses arguments). Le texte est résolu au moment de répondre.
 */
public record ErreurChamp(String champ, CodeChamp code, String cleMessage, List<Object> arguments) {

    public ErreurChamp {
        arguments = List.copyOf(arguments);
    }

    /** Raccourci : erreur de champ avec les arguments du message dans l'ordre de {@code {0}}, {@code {1}}… */
    public static ErreurChamp de(String champ, CodeChamp code, String cleMessage, Object... arguments) {
        return new ErreurChamp(champ, code, cleMessage, List.of(arguments));
    }
}
