package app.maevidoo.common.business;

import app.maevidoo.common.api.FieldCode;
import java.util.ArrayList;
import java.util.List;

/**
 * Which page of a list is asked for: {@code page} from 0, {@code size} items per page.
 * Shared by every list of the API, so that the defaults and limits are the same everywhere.
 */
public record PageQuery(int page, int size) {

    public static final int FIRST_PAGE = 0;
    public static final int DEFAULT_SIZE = 20;
    public static final int SIZE_MIN = 1;
    public static final int SIZE_MAX = 100;
    /** Highest page number accepted: keeps {@code page * size} within an {@code int}. */
    public static final int PAGE_MAX = Integer.MAX_VALUE / SIZE_MAX;

    /** Names of the query parameters (HTTP contract), also the {@code field} of their errors. */
    public static final String PAGE = "page";
    public static final String SIZE = "size";

    /**
     * Checks the parameters sent; a missing one takes its default (first page, {@value #DEFAULT_SIZE} items).
     * Throws {@link InvalidInputException} with one {@code out_of_range} error per faulty parameter.
     */
    public static PageQuery of(Integer page, Integer size) {
        int pageValue = page == null ? FIRST_PAGE : page;
        int sizeValue = size == null ? DEFAULT_SIZE : size;
        List<FieldError> errors = new ArrayList<>();
        if (pageValue < FIRST_PAGE || pageValue > PAGE_MAX) {
            errors.add(FieldError.of(PAGE, FieldCode.OUT_OF_RANGE, "error.page.page.out_of_range", FIRST_PAGE, PAGE_MAX));
        }
        if (sizeValue < SIZE_MIN || sizeValue > SIZE_MAX) {
            errors.add(FieldError.of(SIZE, FieldCode.OUT_OF_RANGE, "error.page.size.out_of_range", SIZE_MIN, SIZE_MAX));
        }
        if (!errors.isEmpty()) {
            throw new InvalidInputException(errors);
        }
        return new PageQuery(pageValue, sizeValue);
    }
}
