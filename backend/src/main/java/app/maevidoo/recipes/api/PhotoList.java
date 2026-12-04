package app.maevidoo.recipes.api;

import java.util.List;

/** The photos of a recipe, cover first: the answer of every change to the photos. */
public record PhotoList(List<PhotoRef> photos) {

    public PhotoList {
        photos = List.copyOf(photos);
    }
}
