package app.maevidoo.nutrition.api;

/** The values of a nutrition label (HTTP contract): energy in kcal, the others in grams. */
public record Nutrients(Amount energyKcal, Amount protein, Amount carbohydrates, Amount sugars, Amount fat,
        Amount saturatedFat, Amount fibre, Amount salt) {
}
