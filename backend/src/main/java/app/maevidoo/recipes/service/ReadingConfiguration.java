package app.maevidoo.recipes.service;

import app.maevidoo.recipes.business.RecipeReaders;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Wires the readers of a photo ({@link app.maevidoo.recipes.business.RecipeReader}): Ollama, the default, and
 * Claude, when the cook asks for it.
 */
@Configuration
@EnableConfigurationProperties({ReadingProperties.class, OllamaProperties.class})
class ReadingConfiguration {

    /** Closed with the application (its HTTP client holds threads and connections). */
    @Bean
    ClaudeRecipeReader claudeRecipeReader(ReadingProperties properties) {
        return new ClaudeRecipeReader(properties);
    }

    /** Closed with the application (its HTTP client holds threads and connections). */
    @Bean
    OllamaRecipeReader ollamaRecipeReader(OllamaProperties properties) {
        return new OllamaRecipeReader(properties);
    }

    @Bean
    RecipeReaders recipeReaders(OllamaRecipeReader ollama, ClaudeRecipeReader claude) {
        return new RecipeReaders(ollama, claude);
    }
}
