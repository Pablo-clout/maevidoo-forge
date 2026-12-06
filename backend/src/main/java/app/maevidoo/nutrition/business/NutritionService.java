package app.maevidoo.nutrition.business;

import app.maevidoo.common.business.FieldError;
import app.maevidoo.nutrition.api.ChoiceInput;
import app.maevidoo.nutrition.api.ChoiceResult;
import app.maevidoo.nutrition.api.Composition;
import app.maevidoo.nutrition.api.CompositionInput;
import app.maevidoo.nutrition.api.Food;
import app.maevidoo.nutrition.api.IngredientComposition;
import app.maevidoo.nutrition.api.IngredientLine;
import app.maevidoo.nutrition.api.MatchedBy;
import app.maevidoo.nutrition.api.Weight;
import app.maevidoo.nutrition.business.CompositionCalculator.Counted;
import app.maevidoo.nutrition.business.CompositionCalculator.Totals;
import app.maevidoo.nutrition.data.CiqualFood;
import app.maevidoo.nutrition.data.CiqualTable;
import app.maevidoo.nutrition.data.IngredientChoiceEntity;
import app.maevidoo.nutrition.data.IngredientChoiceRepository;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Use cases of the nutrition zone: the composition of a dish from its ingredient lines, and the cook's
 * food choice for an ingredient name (kept for every recipe). The zone never reads the recipes.
 */
@Service
public class NutritionService {

    private final CiqualTable table;
    private final FoodMatcher matcher;
    private final WeightEstimator weights;
    private final IngredientChoiceRepository choices;
    private final TransactionTemplate writes;

    NutritionService(CiqualTable table, FoodMatcher matcher, WeightEstimator weights,
            IngredientChoiceRepository choices, PlatformTransactionManager transactions) {
        this.table = table;
        this.matcher = matcher;
        this.weights = weights;
        this.choices = choices;
        this.writes = new TransactionTemplate(transactions);
    }

    /**
     * The composition of the lines sent (AC-2): per line the food counted (the cook's choice for the name,
     * else the automatic match), its weight; the sums of the counted lines for the recipe and per serving.
     */
    @Transactional(readOnly = true)
    public Composition composition(CompositionInput input) {
        CompositionInput cleaned = NutritionValidator.validate(input);
        List<String> keys = cleaned.ingredients().stream().map(l -> IngredientKey.of(l.name())).toList();
        Map<String, String> chosen = choices.findAllById(keys.stream().filter(k -> !k.isEmpty()).distinct().toList()).stream()
                .collect(Collectors.toMap(IngredientChoiceEntity::ingredientKey, IngredientChoiceEntity::foodCode));

        List<IngredientComposition> lines = new ArrayList<>();
        List<Counted> counted = new ArrayList<>();
        boolean estimated = false;
        for (int i = 0; i < cleaned.ingredients().size(); i++) {
            IngredientLine line = cleaned.ingredients().get(i);
            Optional<CiqualFood> choice = table.find(chosen.get(keys.get(i)));
            Optional<CiqualFood> food = choice.isPresent() ? choice : matcher.match(line.name(), line.unit());
            MatchedBy by = choice.isPresent() ? MatchedBy.CHOSEN : food.isPresent() ? MatchedBy.AUTOMATIC : MatchedBy.NONE;
            // a chosen food with no piece weight takes the piece weight of the automatic match (contract § Weights)
            CiqualFood fallback = choice.isPresent() && line.unit() == null ? matcher.match(line.name()).orElse(null) : null;
            WeightEstimator.Estimate weight = weights.estimate(line.quantity(), line.unit(), food.orElse(null), fallback);
            BigDecimal grams = null;
            if (food.isPresent() && weight.grams() != null) {
                counted.add(new Counted(food.get(), weight.grams()));
                grams = CompositionCalculator.roundGrams(weight.grams());
                estimated |= weight.weight() == Weight.ESTIMATED;
            }
            lines.add(new IngredientComposition(input.ingredients().get(i).name(), food.map(NutritionService::food).orElse(null),
                    by, grams, weight.weight()));
        }
        Totals totals = CompositionCalculator.sum(counted);
        int servings = cleaned.servings();
        return new Composition(servings, totals.divideBy(1), totals.divideBy(servings), lines, estimated,
                lines.size() - counted.size());
    }

    /**
     * Keeps {@code foodCode} as the food of this ingredient name, for every recipe (AC-5); replaces an earlier
     * choice. {@code ingredient} 1..120 once cleaned; an unknown code is a {@code format} error on {@code foodCode}.
     */
    public ChoiceResult choose(ChoiceInput input) { // not @Transactional: each write attempt is its own transaction
        List<FieldError> errors = new ArrayList<>();
        String ingredient = NutritionValidator.validateIngredient(input.ingredient(), errors);
        Optional<CiqualFood> food = table.find(input.foodCode());
        if (food.isEmpty()) {
            errors.add(NutritionValidator.unknownFood());
        }
        NutritionValidator.throwIfAny(errors);

        String key = IngredientKey.of(ingredient);
        String code = food.get().code();
        try {
            writes.executeWithoutResult(status -> choices.upsert(key, code));
        } catch (DataIntegrityViolationException raced) {
            // another request inserted the same new key in between: the row exists now, the retry updates it
            writes.executeWithoutResult(status -> choices.upsert(key, code));
        }
        return new ChoiceResult(ingredient, food(food.get()));
    }

    /** Forgets the choice of this ingredient name: the match is automatic again. Nothing to forget is fine. */
    @Transactional
    public void forget(String ingredient) {
        List<FieldError> errors = new ArrayList<>();
        String cleaned = NutritionValidator.validateIngredient(ingredient, errors);
        NutritionValidator.throwIfAny(errors);
        choices.removeByKey(IngredientKey.of(cleaned));
    }

    private static Food food(CiqualFood food) {
        return new Food(food.code(), food.name());
    }
}
