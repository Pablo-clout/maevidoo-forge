package app.maevidoo.recettes;

import app.maevidoo.commun.VersionPerimeeException;
import java.text.Collator;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Cas d'usage de la zone recettes : lister, lire, créer, modifier, supprimer. */
@Service
class RecetteService {

    /** Ordre de la liste : français, sans tenir compte de la casse ni des accents. */
    private static final Locale LANGUE_DU_TRI = Locale.FRENCH;

    private final RecetteRepository recettes;
    private final Clock horloge;

    RecetteService(RecetteRepository recettes, Clock horloge) {
        this.recettes = recettes;
        this.horloge = horloge;
    }

    @Transactional(readOnly = true)
    List<RecetteResume> lister() {
        Collator collator = Collator.getInstance(LANGUE_DU_TRI);
        collator.setStrength(Collator.PRIMARY);
        return recettes.resumes().stream()
                .sorted(Comparator.comparing(RecetteResume::titre, collator).thenComparing(RecetteResume::id))
                .toList();
    }

    @Transactional(readOnly = true)
    Recette lire(long id) {
        return trouver(id).versRecette();
    }

    @Transactional
    Recette creer(RecetteSaisie saisie) {
        RecetteSaisie nette = ValidateurRecette.valider(saisie);
        RecetteEntite recette = recettes.saveAndFlush(new RecetteEntite(nette, maintenant()));
        return recette.versRecette();
    }

    /**
     * Remplace le contenu si {@code version} est celle en base, sinon 409. Deux modifications
     * simultanées avec la même version : la seconde échoue à l'écriture (colonne version), aussi en 409.
     */
    @Transactional
    Recette modifier(long id, RecetteModification modification) {
        RecetteEntite recette = trouver(id);
        RecetteSaisie nette = ValidateurRecette.valider(modification);
        if (recette.version() != modification.version()) {
            throw new VersionPerimeeException();
        }
        recette.remplacer(nette, apres(recette.modifieeLe()));
        recettes.flush(); // pour rendre la version incrémentée
        return recette.versRecette();
    }

    @Transactional
    void supprimer(long id) {
        if (recettes.supprimerParId(id) == 0) {
            throw new RecetteIntrouvableException();
        }
    }

    private RecetteEntite trouver(long id) {
        return recettes.findById(id).orElseThrow(RecetteIntrouvableException::new);
    }

    /** Dates gardées à la milliseconde (contrat HTTP). */
    private Instant maintenant() {
        return horloge.instant().truncatedTo(ChronoUnit.MILLIS);
    }

    /** Une modification avance toujours {@code modifieeLe}, même dans la même milliseconde. */
    private Instant apres(Instant precedente) {
        Instant maintenant = maintenant();
        return maintenant.isAfter(precedente) ? maintenant : precedente.plusMillis(1);
    }
}
