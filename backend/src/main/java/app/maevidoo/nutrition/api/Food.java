package app.maevidoo.nutrition.api;

/** A food of the Ciqual table (HTTP contract): its {@code alim_code} and {@code alim_nom_fr}. */
public record Food(String code, String name) {
}
