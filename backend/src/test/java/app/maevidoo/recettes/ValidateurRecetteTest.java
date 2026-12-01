package app.maevidoo.recettes;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import app.maevidoo.commun.ErreurChamp;
import app.maevidoo.commun.SaisieInvalideException;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.junit.jupiter.api.Test;

class ValidateurRecetteTest {

    private static Ingredient ingredient(String nom) {
        return new Ingredient(null, null, nom);
    }

    private static RecetteSaisie saisie(String titre, Integer portions, List<Ingredient> ingredients, List<Etape> etapes) {
        return new RecetteSaisie(titre, portions, ingredients, etapes);
    }

    private static RecetteSaisie valide() {
        return saisie("Tarte", 4, List.of(ingredient("Farine")), List.of(new Etape("Cuire")));
    }

    /** Les erreurs levées, au format « champ:code ». */
    private static List<String> erreurs(RecetteSaisie saisie) {
        try {
            ValidateurRecette.valider(saisie);
            return List.of();
        } catch (SaisieInvalideException ex) {
            return ex.erreurs().stream().map(e -> e.champ() + ":" + e.code().valeur()).toList();
        }
    }

    private static String texte(int longueur) {
        return "a".repeat(longueur);
    }

    @Test
    void uneSaisieValideEstRendueNettoyee() {
        RecetteSaisie nette = ValidateurRecette.valider(saisie("  Tarte  ", 4,
                List.of(new Ingredient(new BigDecimal("0.500"), "  ", " Farine\t")),
                List.of(new Etape("\n Cuire 　"))));
        assertThat(nette.titre()).isEqualTo("Tarte");
        assertThat(nette.ingredients()).containsExactly(new Ingredient(new BigDecimal("0.5"), null, "Farine"));
        assertThat(nette.etapes()).containsExactly(new Etape("Cuire"));
    }

    @Test
    void titreObligatoireApresRetraitDesBlancs() {
        assertThat(erreurs(saisie(null, 4, List.of(ingredient("a")), List.of(new Etape("b"))))).containsExactly("titre:obligatoire");
        assertThat(erreurs(saisie(" \t ﻿ ", 4, List.of(ingredient("a")), List.of(new Etape("b"))))).containsExactly("titre:obligatoire");
    }

    @Test
    void titreDe120AccepteEt121Refuse() {
        assertThat(erreurs(saisie("  " + texte(120) + "  ", 4, List.of(ingredient("a")), List.of(new Etape("b"))))).isEmpty();
        assertThat(erreurs(saisie(texte(121), 4, List.of(ingredient("a")), List.of(new Etape("b"))))).containsExactly("titre:trop_long");
    }

    @Test
    void longueurEnUnitesUtf16() {
        String emoji = "🍰"; // 2 unités UTF-16
        assertThat(erreurs(saisie(emoji.repeat(60), 4, List.of(ingredient("a")), List.of(new Etape("b"))))).isEmpty();
        assertThat(erreurs(saisie(emoji.repeat(60) + "a", 4, List.of(ingredient("a")), List.of(new Etape("b"))))).containsExactly("titre:trop_long");
    }

    @Test
    void portionsEntre1Et100() {
        assertThat(erreurs(saisie("T", 1, List.of(ingredient("a")), List.of(new Etape("b"))))).isEmpty();
        assertThat(erreurs(saisie("T", 100, List.of(ingredient("a")), List.of(new Etape("b"))))).isEmpty();
        assertThat(erreurs(saisie("T", 0, List.of(ingredient("a")), List.of(new Etape("b"))))).containsExactly("portions:hors_limites");
        assertThat(erreurs(saisie("T", 101, List.of(ingredient("a")), List.of(new Etape("b"))))).containsExactly("portions:hors_limites");
        assertThat(erreurs(saisie("T", null, List.of(ingredient("a")), List.of(new Etape("b"))))).containsExactly("portions:obligatoire");
    }

    @Test
    void listesVidesOuAbsentes() {
        assertThat(erreurs(saisie("T", 4, null, List.of()))).containsExactly("ingredients:liste_vide", "etapes:liste_vide");
        assertThat(erreurs(saisie("T", 4, List.of(), null))).containsExactly("ingredients:liste_vide", "etapes:liste_vide");
    }

    @Test
    void centElementsAcceptesCentUnRefuses() {
        List<Ingredient> cent = Collections.nCopies(100, ingredient("a"));
        List<Etape> centEtapes = Collections.nCopies(100, new Etape("b"));
        assertThat(erreurs(saisie("T", 4, cent, centEtapes))).isEmpty();
        List<Ingredient> centUn = new ArrayList<>(cent);
        centUn.add(ingredient("a"));
        List<Etape> centUnEtapes = new ArrayList<>(centEtapes);
        centUnEtapes.add(new Etape("b"));
        assertThat(erreurs(saisie("T", 4, centUn, centUnEtapes))).containsExactly("ingredients:liste_trop_longue", "etapes:liste_trop_longue");
        // Mend X2 : entrées fautives d'une liste trop longue non détaillées.
        List<Ingredient> videsTropNombreux = Collections.nCopies(101, ingredient(" "));
        assertThat(erreurs(saisie("T", 4, videsTropNombreux, centEtapes))).containsExactly("ingredients:liste_trop_longue");
    }

    @Test
    void nomUniteEtTexteAuxLimitesAvecIndexEnvoye() {
        assertThat(erreurs(saisie("T", 4,
                List.of(ingredient("ok"), new Ingredient(null, texte(20), texte(120))),
                List.of(new Etape(texte(2000)))))).isEmpty();
        assertThat(erreurs(saisie("T", 4,
                List.of(ingredient("ok"), new Ingredient(null, texte(21), texte(121)), ingredient("  ")),
                List.of(new Etape("x"), new Etape(texte(2001)), new Etape(" "))))).containsExactly(
                        "ingredients[1].nom:trop_long", "ingredients[1].unite:trop_long", "ingredients[2].nom:obligatoire",
                        "etapes[1].texte:trop_long", "etapes[2].texte:obligatoire");
    }

    @Test
    void elementNulDansUneListe() {
        List<Ingredient> ingredients = new ArrayList<>();
        ingredients.add(null);
        List<Etape> etapes = new ArrayList<>();
        etapes.add(null);
        assertThat(erreurs(saisie("T", 4, ingredients, etapes))).containsExactly("ingredients[0].nom:obligatoire", "etapes[0].texte:obligatoire");
    }

    @Test
    void quantiteAuxLimites() {
        assertThat(erreurs(quantite("0.001"))).isEmpty();
        assertThat(erreurs(quantite("1000000"))).isEmpty();
        assertThat(erreurs(quantite("1000000.000"))).isEmpty();
        assertThat(erreurs(quantite("1.250"))).isEmpty();
        assertThat(erreurs(quantite("0"))).containsExactly("ingredients[0].quantite:hors_limites");
        assertThat(erreurs(quantite("-1"))).containsExactly("ingredients[0].quantite:hors_limites");
        assertThat(erreurs(quantite("1000000.001"))).containsExactly("ingredients[0].quantite:hors_limites");
        assertThat(erreurs(quantite("0.0001"))).containsExactly("ingredients[0].quantite:trop_de_decimales");
        // Mend X1 : exposants énormes, refusés sans normaliser.
        assertThat(erreurs(quantite("1e1000000000"))).containsExactly("ingredients[0].quantite:hors_limites");
        assertThat(erreurs(quantite("-1e1000000000"))).containsExactly("ingredients[0].quantite:hors_limites");
        assertThat(erreurs(quantite("1e-1000000000"))).containsExactly("ingredients[0].quantite:trop_de_decimales");
    }

    @Test
    void quantiteNormalisee() {
        assertThat(ValidateurRecette.normaliser(new BigDecimal("1E+6")).toString()).isEqualTo("1000000");
        assertThat(ValidateurRecette.normaliser(new BigDecimal("0.500")).toString()).isEqualTo("0.5");
        assertThat(ValidateurRecette.normaliser(new BigDecimal("12.000")).toString()).isEqualTo("12");
    }

    @Test
    void versionObligatoireEnModification() {
        RecetteSaisie s = valide();
        assertThatThrownBy(() -> ValidateurRecette.valider(
                new RecetteModification(s.titre(), s.portions(), s.ingredients(), s.etapes(), null)))
                .isInstanceOfSatisfying(SaisieInvalideException.class,
                        ex -> assertThat(ex.erreurs()).extracting(ErreurChamp::champ).containsExactly("version"));
    }

    private static RecetteSaisie quantite(String valeur) {
        return saisie("T", 4, List.of(new Ingredient(new BigDecimal(valeur), "g", "Sucre")), List.of(new Etape("b")));
    }
}
