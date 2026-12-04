package app.maevidoo.nutrition.business;

import static org.assertj.core.api.Assertions.assertThat;

import app.maevidoo.nutrition.api.Weight;
import app.maevidoo.nutrition.business.WeightEstimator.Estimate;
import app.maevidoo.nutrition.data.CiqualFood;
import app.maevidoo.nutrition.data.CiqualTable;
import app.maevidoo.nutrition.data.NutritionFiles;
import java.math.BigDecimal;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.api.Test;

/** AC-3: the weight of a line, from its quantity and unit (data files of the zone). */
class WeightEstimatorTest {

    private static final CiqualTable TABLE = new CiqualTable();
    private static final WeightEstimator WEIGHTS = new WeightEstimator(TABLE, new NutritionFiles());
    private static final CiqualFood FLOUR = TABLE.find("9436").orElseThrow();
    private static final CiqualFood EGG = TABLE.find("22000").orElseThrow();

    @ParameterizedTest
    @CsvSource({
            "250, g, 250, exact",
            "0.5, kg, 500, exact",
            "1.5, KG, 1500, exact",
            "200, mg, 0.2, exact",
            "20, cl, 200, estimated",
            "25, ml, 25, estimated",
            "1, dl, 100, estimated",
            "0.5, l, 500, estimated",
            "2, c. à soupe, 30, estimated",
            "2, cuillères à soupe, 30, estimated",
            "2, cs, 30, estimated",
            "2, càs, 30, estimated",
            "2, CàS, 30, estimated",
            "1, c. à café, 5, estimated",
            "1, cc, 5, estimated",
            "1, pincée, 0.5, estimated",
            "3, gousses, 15, estimated",
            "1, bouquet, 40, estimated",
            "2, cuillerées à soupe, 30, estimated",
            "1, cuil. à café, 5, estimated",
            "1, cuillère à dessert, 10, estimated",
            "1, cuillère, 10, estimated",
            "1, boîte, 400, estimated",
            "1, boite, 400, estimated",
            "3, morceaux, 60, estimated",
            "1, filet, 5, estimated",
    })
    void knownUnits(String quantity, String unit, String grams, String weight) {
        Estimate estimate = WEIGHTS.estimate(new BigDecimal(quantity), unit, FLOUR);
        assertThat(estimate.grams()).isEqualByComparingTo(grams);
        assertThat(estimate.weight().code()).isEqualTo(weight);
    }

    @Test
    void withoutUnitThePieceWeightOfTheFoodCounted() {
        Estimate eggs = WEIGHTS.estimate(new BigDecimal("2"), null, EGG);
        assertThat(eggs.grams()).isEqualByComparingTo("100");
        assertThat(eggs.weight()).isEqualTo(Weight.ESTIMATED);
    }

    @Test
    void aChosenFoodWithoutPieceWeightTakesTheOneOfTheAutomaticMatch() {
        CiqualFood duckEgg = TABLE.find("22060").orElseThrow(); // no piece weight
        assertThat(WEIGHTS.estimate(new BigDecimal("2"), null, duckEgg)).isEqualTo(Estimate.UNKNOWN);
        Estimate eggs = WEIGHTS.estimate(new BigDecimal("2"), null, duckEgg, EGG);
        assertThat(eggs.grams()).isEqualByComparingTo("100");
        assertThat(eggs.weight()).isEqualTo(Weight.ESTIMATED);
        // the food's own piece weight wins over the fallback
        assertThat(WEIGHTS.estimate(BigDecimal.ONE, null, EGG, FLOUR).grams()).isEqualByComparingTo("50");
    }

    @Test
    void unknownWeights() {
        assertThat(WEIGHTS.estimate(null, "g", FLOUR)).isEqualTo(Estimate.UNKNOWN);         // no quantity
        assertThat(WEIGHTS.estimate(BigDecimal.ONE, "barquette", FLOUR)).isEqualTo(Estimate.UNKNOWN); // unknown unit
        assertThat(WEIGHTS.estimate(BigDecimal.ONE, null, FLOUR)).isEqualTo(Estimate.UNKNOWN);  // no piece weight
        assertThat(WEIGHTS.estimate(BigDecimal.ONE, null, null)).isEqualTo(Estimate.UNKNOWN);   // no food
    }
}
