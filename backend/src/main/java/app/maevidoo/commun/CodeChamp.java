package app.maevidoo.commun;

/** Codes stables d'une erreur de champ, lus par les clients (contrat HTTP). */
public enum CodeChamp {
    OBLIGATOIRE("obligatoire"),
    TROP_LONG("trop_long"),
    HORS_LIMITES("hors_limites"),
    TROP_DE_DECIMALES("trop_de_decimales"),
    LISTE_VIDE("liste_vide"),
    LISTE_TROP_LONGUE("liste_trop_longue"),
    FORMAT("format"),
    CONFLIT("conflit");

    private final String valeur;

    CodeChamp(String valeur) {
        this.valeur = valeur;
    }

    /** La valeur écrite dans le JSON ({@code obligatoire}, {@code trop_long}…). */
    public String valeur() {
        return valeur;
    }
}
