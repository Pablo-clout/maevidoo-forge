package app.maevidoo.recettes;

import java.net.URI;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** API REST des recettes ({@code /api/recettes}) ; contrat : {@code epics/planned/recettes/T01/task.md} § Shared shapes. */
@RestController
@RequestMapping(RecetteControleur.CHEMIN)
class RecetteControleur {

    static final String CHEMIN = "/api/recettes";
    private static final int CHIFFRES_MAX_ID = 18; // tient toujours dans un long

    private final RecetteService service;

    RecetteControleur(RecetteService service) {
        this.service = service;
    }

    @GetMapping
    List<RecetteResume> lister() {
        return service.lister();
    }

    @GetMapping("/{id}")
    Recette lire(@PathVariable("id") String id) {
        return service.lire(identifiant(id));
    }

    @PostMapping
    ResponseEntity<Recette> creer(@RequestBody RecetteSaisie saisie) {
        Recette recette = service.creer(saisie);
        return ResponseEntity.created(URI.create(CHEMIN + "/" + recette.id())).body(recette);
    }

    @PutMapping("/{id}")
    Recette modifier(@PathVariable("id") String id, @RequestBody RecetteModification modification) {
        return service.modifier(identifiant(id), modification);
    }

    @DeleteMapping("/{id}")
    ResponseEntity<Void> supprimer(@PathVariable("id") String id) {
        service.supprimer(identifiant(id));
        return ResponseEntity.noContent().build();
    }

    /** Un id non numérique (ou trop grand) ne désigne aucune recette : 404, comme un id inconnu. */
    private static long identifiant(String brut) {
        if (brut.isEmpty() || brut.length() > CHIFFRES_MAX_ID || !brut.chars().allMatch(c -> c >= '0' && c <= '9')) {
            throw new RecetteIntrouvableException();
        }
        return Long.parseLong(brut);
    }
}
