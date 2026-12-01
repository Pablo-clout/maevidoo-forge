package app.maevidoo.recettes;

import app.maevidoo.commun.CodeChamp;
import app.maevidoo.commun.ErreurChamp;
import app.maevidoo.commun.SaisieInvalideException;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

/**
 * Règles de saisie d'une recette (contrat HTTP § Limites) : retire les blancs autour des textes,
 * vérifie chaque limite et rend la saisie nettoyée, ou lance {@link SaisieInvalideException}
 * avec une erreur par champ fautif ({@code i} = index dans le tableau envoyé).
 */
final class ValidateurRecette {

    static final int TITRE_MAX = 120;
    static final int PORTIONS_MIN = 1;
    static final int PORTIONS_MAX = 100;
    static final int LISTE_MAX = 100;
    static final int NOM_MAX = 120;
    static final int UNITE_MAX = 20;
    static final int TEXTE_MAX = 2000;
    static final int DECIMALES_MAX = 3;
    static final BigDecimal QUANTITE_MAX = BigDecimal.valueOf(1_000_000);

    private ValidateurRecette() {
    }

    /** Valide une création ; rend la saisie nettoyée (blancs retirés, unité vide → null, quantité normalisée). */
    static RecetteSaisie valider(RecetteSaisie saisie) {
        List<ErreurChamp> erreurs = new ArrayList<>();
        RecetteSaisie nette = verifier(saisie, erreurs);
        lancerSi(erreurs);
        return nette;
    }

    /** Valide une modification : la saisie, plus la {@code version} obligatoire. */
    static RecetteSaisie valider(RecetteModification modification) {
        List<ErreurChamp> erreurs = new ArrayList<>();
        RecetteSaisie nette = verifier(modification.saisie(), erreurs);
        if (modification.version() == null) {
            erreurs.add(ErreurChamp.de("version", CodeChamp.OBLIGATOIRE, "erreur.recette.version.obligatoire"));
        }
        lancerSi(erreurs);
        return nette;
    }

    /**
     * Écrit une quantité sans zéros de fin ni notation scientifique ({@code 0.500} → {@code 0.5},
     * {@code 1E+6} → {@code 1000000}).
     */
    static BigDecimal normaliser(BigDecimal quantite) {
        if (quantite == null) {
            return null;
        }
        BigDecimal sansZeros = quantite.stripTrailingZeros();
        return sansZeros.scale() < 0 ? sansZeros.setScale(0) : sansZeros;
    }

    /**
     * Retire les blancs autour comme {@code String.prototype.trim()} en JavaScript (le front compte
     * les longueurs ainsi) : espaces Unicode, tabulations, fins de ligne, U+FEFF.
     */
    static String nettoyer(String texte) {
        if (texte == null) {
            return null;
        }
        int debut = 0;
        int fin = texte.length();
        while (debut < fin && estBlanc(texte.charAt(debut))) {
            debut++;
        }
        while (fin > debut && estBlanc(texte.charAt(fin - 1))) {
            fin--;
        }
        return texte.substring(debut, fin);
    }

    private static boolean estBlanc(char c) {
        return c == '\t' || c == '\n' || c == '\u000B' || c == '\f' || c == '\r' || c == '﻿'
                || c == ' ' || c == ' ' || Character.getType(c) == Character.SPACE_SEPARATOR;
    }

    private static RecetteSaisie verifier(RecetteSaisie saisie, List<ErreurChamp> erreurs) {
        String titre = nettoyer(saisie.titre());
        if (titre == null || titre.isEmpty()) {
            erreurs.add(ErreurChamp.de("titre", CodeChamp.OBLIGATOIRE, "erreur.recette.titre.obligatoire"));
        } else if (titre.length() > TITRE_MAX) {
            erreurs.add(ErreurChamp.de("titre", CodeChamp.TROP_LONG, "erreur.recette.titre.trop_long", TITRE_MAX));
        }

        Integer portions = saisie.portions();
        if (portions == null) {
            erreurs.add(ErreurChamp.de("portions", CodeChamp.OBLIGATOIRE, "erreur.recette.portions.obligatoire"));
        } else if (portions < PORTIONS_MIN || portions > PORTIONS_MAX) {
            erreurs.add(ErreurChamp.de("portions", CodeChamp.HORS_LIMITES, "erreur.recette.portions.hors_limites",
                    PORTIONS_MIN, PORTIONS_MAX));
        }

        List<Ingredient> ingredients = verifierIngredients(saisie.ingredients(), erreurs);
        List<Etape> etapes = verifierEtapes(saisie.etapes(), erreurs);
        return new RecetteSaisie(titre, portions, ingredients, etapes);
    }

    private static List<Ingredient> verifierIngredients(List<Ingredient> envoyes, List<ErreurChamp> erreurs) {
        if (envoyes == null || envoyes.isEmpty()) {
            erreurs.add(ErreurChamp.de("ingredients", CodeChamp.LISTE_VIDE, "erreur.recette.ingredients.liste_vide"));
            return List.of();
        }
        if (envoyes.size() > LISTE_MAX) {
            erreurs.add(ErreurChamp.de("ingredients", CodeChamp.LISTE_TROP_LONGUE,
                    "erreur.recette.ingredients.liste_trop_longue", LISTE_MAX));
            return List.of(); // pas de vérification par entrée : la réponse resterait bornée par la taille envoyée
        }
        List<Ingredient> nets = new ArrayList<>();
        for (int i = 0; i < envoyes.size(); i++) {
            Ingredient envoye = envoyes.get(i) == null ? new Ingredient(null, null, null) : envoyes.get(i);
            String champ = "ingredients[" + i + "].";
            int numero = i + 1;

            String nom = nettoyer(envoye.nom());
            if (nom == null || nom.isEmpty()) {
                erreurs.add(ErreurChamp.de(champ + "nom", CodeChamp.OBLIGATOIRE,
                        "erreur.recette.ingredient.nom.obligatoire", numero));
            } else if (nom.length() > NOM_MAX) {
                erreurs.add(ErreurChamp.de(champ + "nom", CodeChamp.TROP_LONG,
                        "erreur.recette.ingredient.nom.trop_long", numero, NOM_MAX));
            }

            // Plage vérifiée avant toute normalisation : signum et compareTo restent rapides même pour 1e1000000000,
            // alors que stripTrailingZeros/setScale sur un tel exposant coûtent des minutes ou lèvent une exception.
            BigDecimal quantite = envoye.quantite();
            boolean quantiteDansLaPlage = true;
            if (quantite != null) {
                if (quantite.signum() <= 0 || quantite.compareTo(QUANTITE_MAX) > 0) {
                    quantiteDansLaPlage = false;
                    erreurs.add(ErreurChamp.de(champ + "quantite", CodeChamp.HORS_LIMITES,
                            "erreur.recette.ingredient.quantite.hors_limites", numero, QUANTITE_MAX.toPlainString()));
                } else if (quantite.stripTrailingZeros().scale() > DECIMALES_MAX) {
                    erreurs.add(ErreurChamp.de(champ + "quantite", CodeChamp.TROP_DE_DECIMALES,
                            "erreur.recette.ingredient.quantite.trop_de_decimales", numero, DECIMALES_MAX));
                }
            }

            String unite = nettoyer(envoye.unite());
            if (unite != null && unite.isEmpty()) {
                unite = null;
            }
            if (unite != null && unite.length() > UNITE_MAX) {
                erreurs.add(ErreurChamp.de(champ + "unite", CodeChamp.TROP_LONG,
                        "erreur.recette.ingredient.unite.trop_long", numero, UNITE_MAX));
            }
            nets.add(new Ingredient(quantiteDansLaPlage ? normaliser(quantite) : quantite, unite, nom));
        }
        return nets;
    }

    private static List<Etape> verifierEtapes(List<Etape> envoyees, List<ErreurChamp> erreurs) {
        if (envoyees == null || envoyees.isEmpty()) {
            erreurs.add(ErreurChamp.de("etapes", CodeChamp.LISTE_VIDE, "erreur.recette.etapes.liste_vide"));
            return List.of();
        }
        if (envoyees.size() > LISTE_MAX) {
            erreurs.add(ErreurChamp.de("etapes", CodeChamp.LISTE_TROP_LONGUE,
                    "erreur.recette.etapes.liste_trop_longue", LISTE_MAX));
            return List.of(); // pas de vérification par entrée : la réponse resterait bornée par la taille envoyée
        }
        List<Etape> nettes = new ArrayList<>();
        for (int i = 0; i < envoyees.size(); i++) {
            String texte = envoyees.get(i) == null ? null : nettoyer(envoyees.get(i).texte());
            String champ = "etapes[" + i + "].texte";
            int numero = i + 1;
            if (texte == null || texte.isEmpty()) {
                erreurs.add(ErreurChamp.de(champ, CodeChamp.OBLIGATOIRE, "erreur.recette.etape.texte.obligatoire", numero));
            } else if (texte.length() > TEXTE_MAX) {
                erreurs.add(ErreurChamp.de(champ, CodeChamp.TROP_LONG, "erreur.recette.etape.texte.trop_long",
                        numero, TEXTE_MAX));
            }
            nettes.add(new Etape(texte));
        }
        return nettes;
    }

    private static void lancerSi(List<ErreurChamp> erreurs) {
        if (!erreurs.isEmpty()) {
            throw new SaisieInvalideException(erreurs);
        }
    }
}
