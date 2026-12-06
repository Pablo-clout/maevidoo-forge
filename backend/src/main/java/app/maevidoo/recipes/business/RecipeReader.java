package app.maevidoo.recipes.business;

import app.maevidoo.recipes.api.PhotoFormat;

/**
 * Reads the recipe written on a photo (printed page or handwriting). The use case does not know who reads:
 * Ollama on the cook's computer or Claude (Anthropic API), see {@link RecipeReaders}; replaceable without
 * changing the route nor the front end.
 */
public interface RecipeReader {

    /**
     * Reads the image (a JPEG or PNG that decodes) and returns what was found on it, unchecked.
     *
     * @throws RecipeReadingException {@code reading_unavailable} when the reader is not configured,
     *                                {@code reading_failed} when the reading failed, was refused or timed out
     */
    RawRecipeReading read(byte[] image, PhotoFormat format);
}
