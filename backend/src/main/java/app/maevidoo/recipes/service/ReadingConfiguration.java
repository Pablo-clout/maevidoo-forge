package app.maevidoo.recipes.service;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Wires the {@link app.maevidoo.recipes.business.RecipeReader} of the application: Claude. */
@Configuration
@EnableConfigurationProperties(ReadingProperties.class)
class ReadingConfiguration {

    /** Closed with the application (its HTTP client holds threads and connections). */
    @Bean
    ClaudeRecipeReader claudeRecipeReader(ReadingProperties properties) {
        return new ClaudeRecipeReader(properties);
    }
}
