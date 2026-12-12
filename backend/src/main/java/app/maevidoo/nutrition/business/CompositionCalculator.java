package app.maevidoo.nutrition.business;

import app.maevidoo.nutrition.api.Amount;
import app.maevidoo.nutrition.api.Nutrients;
import app.maevidoo.nutrition.data.CiqualFood;
import app.maevidoo.nutrition.data.Nutrient;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * The sums of a composition (HTTP contract § Rounding): Σ value per 100 g / 100 × grams over the counted
 * ingredients, exact (unrounded grams included); the division by the servings and the rounding happen at output.
 */
final class CompositionCalculator {

    /** Energy is given to the kcal, the other nutrients to 0.1 g. */
    static final int ENERGY_SCALE = 0;
    static final int GRAMS_SCALE = 1;
    private static final RoundingMode ROUNDING = RoundingMode.HALF_UP;
    private static final int PER_100_G = 2; // value per 100 g × grams, point moved 2 places: exact

    private CompositionCalculator() {
    }

    /** One counted ingredient: its food and its unrounded weight in grams. */
    record Counted(CiqualFood food, BigDecimal grams) {
    }

    /**
     * The exact sums, the nutrients that a counted food has no value for, and those that at least one counted food
     * has a value for.
     */
    record Totals(Map<Nutrient, BigDecimal> sums, Set<Nutrient> incomplete, Set<Nutrient> known) {

        /** The amounts divided by {@code divisor} (1 for the whole recipe), then rounded. */
        Nutrients divideBy(int divisor) {
            return new Nutrients(amount(Nutrient.ENERGY_KCAL, divisor), amount(Nutrient.PROTEIN, divisor),
                    amount(Nutrient.CARBOHYDRATES, divisor), amount(Nutrient.SUGARS, divisor),
                    amount(Nutrient.FAT, divisor), amount(Nutrient.SATURATED_FAT, divisor),
                    amount(Nutrient.FIBRE, divisor), amount(Nutrient.SALT, divisor));
        }

        private Amount amount(Nutrient nutrient, int divisor) {
            BigDecimal value = sums.get(nutrient).divide(BigDecimal.valueOf(divisor), scale(nutrient), ROUNDING);
            return new Amount(value, !incomplete.contains(nutrient), known.contains(nutrient));
        }
    }

    static Totals sum(List<Counted> counted) {
        Map<Nutrient, BigDecimal> sums = new EnumMap<>(Nutrient.class);
        Set<Nutrient> incomplete = EnumSet.noneOf(Nutrient.class);
        Set<Nutrient> known = EnumSet.noneOf(Nutrient.class);
        for (Nutrient nutrient : Nutrient.values()) {
            BigDecimal sum = BigDecimal.ZERO;
            for (Counted c : counted) {
                Optional<BigDecimal> per100g = c.food().per100g(nutrient);
                if (per100g.isEmpty()) {
                    incomplete.add(nutrient);
                } else {
                    known.add(nutrient);
                    sum = sum.add(per100g.get().multiply(c.grams()).movePointLeft(PER_100_G));
                }
            }
            sums.put(nutrient, sum);
        }
        return new Totals(sums, incomplete, known);
    }

    /** The weight given back for a line: rounded to the gram. */
    static BigDecimal roundGrams(BigDecimal grams) {
        return grams.setScale(0, ROUNDING);
    }

    static int scale(Nutrient nutrient) {
        return nutrient == Nutrient.ENERGY_KCAL ? ENERGY_SCALE : GRAMS_SCALE;
    }
}
