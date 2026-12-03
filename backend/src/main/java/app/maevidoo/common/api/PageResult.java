package app.maevidoo.common.api;

import java.util.List;

/**
 * One page of a list (HTTP contract): the items of the page, its number (from 0), its size,
 * and how many items and pages the whole list holds. A page past the end has no items.
 */
public record PageResult<T>(List<T> items, int page, int size, long totalItems, int totalPages) {

    public PageResult {
        items = List.copyOf(items);
    }
}
