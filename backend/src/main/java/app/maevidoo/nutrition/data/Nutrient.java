package app.maevidoo.nutrition.data;

/** The nutrients the API counts, in the order of the columns of {@code ciqual-2025.csv} after the code and name. */
public enum Nutrient {
    ENERGY_KCAL("energyKcal"),
    PROTEIN("protein"),
    CARBOHYDRATES("carbohydrates"),
    SUGARS("sugars"),
    FAT("fat"),
    SATURATED_FAT("saturatedFat"),
    FIBRE("fibre"),
    SALT("salt");

    private final String column;

    Nutrient(String column) {
        this.column = column;
    }

    /** Its column header in {@code ciqual-2025.csv}. */
    public String column() {
        return column;
    }
}
