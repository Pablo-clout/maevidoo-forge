package app.maevidoo.recipes.business;

import app.maevidoo.recipes.api.ReaderChoice;

/**
 * The readers of a photo the application holds, one per {@link ReaderChoice}: the use case picks the one the
 * request names.
 *
 * @param ollama the vision model served by Ollama on the cook's computer (the default reader)
 * @param claude Claude (Anthropic API), used only when the cook asked for it
 */
public record RecipeReaders(RecipeReader ollama, RecipeReader claude) {

    /** The reader of this choice. */
    public RecipeReader of(ReaderChoice choice) {
        return switch (choice) {
            case OLLAMA -> ollama;
            case CLAUDE -> claude;
        };
    }
}
