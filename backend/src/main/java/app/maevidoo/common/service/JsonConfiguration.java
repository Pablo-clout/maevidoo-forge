package app.maevidoo.common.service;

import org.springframework.boot.jackson.autoconfigure.JsonMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.MapperFeature;

/**
 * Strict JSON reading (HTTP contract): an integer is read only from a JSON integer
 * ({@code 2.5} and {@code "4"} are refused), no conversion between text and numbers.
 * Unknown fields are still ignored.
 */
@Configuration
class JsonConfiguration {

    @Bean
    JsonMapperBuilderCustomizer strictReading() {
        return builder -> builder
                .disable(MapperFeature.ALLOW_COERCION_OF_SCALARS)
                .disable(DeserializationFeature.ACCEPT_FLOAT_AS_INT)
                .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
    }
}
