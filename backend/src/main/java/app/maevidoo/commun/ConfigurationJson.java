package app.maevidoo.commun;

import org.springframework.boot.jackson.autoconfigure.JsonMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.MapperFeature;

/**
 * Lecture JSON stricte (contrat HTTP) : un entier se lit seulement d'un entier JSON
 * ({@code 2.5} et {@code "4"} sont refusés), aucune conversion entre texte et nombre.
 * Les champs inconnus restent ignorés.
 */
@Configuration
class ConfigurationJson {

    @Bean
    JsonMapperBuilderCustomizer lectureStricte() {
        return builder -> builder
                .disable(MapperFeature.ALLOW_COERCION_OF_SCALARS)
                .disable(DeserializationFeature.ACCEPT_FLOAT_AS_INT)
                .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
    }
}
