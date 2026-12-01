package app.maevidoo.recettes;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface RecetteRepository extends JpaRepository<RecetteEntite, Long> {

    /** Le résumé de chaque recette, sans charger ingrédients ni étapes. */
    @Query("select new app.maevidoo.recettes.RecetteResume(r.id, r.titre, r.portions, r.modifieeLe) from RecetteEntite r")
    List<RecetteResume> resumes();

    /** Supprime en une requête ; ingrédients et étapes partent par la clé étrangère. Rend le nombre de lignes. */
    @Modifying
    @Query("delete from RecetteEntite r where r.id = :id")
    int supprimerParId(@Param("id") long id);
}
