package app.maevidoo.common.business;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import app.maevidoo.common.api.FieldCode;
import org.assertj.core.groups.Tuple;
import org.junit.jupiter.api.Test;

class PageQueryTest {

    @Test
    void missingParametersTakeTheDefaults() {
        assertThat(PageQuery.of(null, null)).isEqualTo(new PageQuery(0, 20));
    }

    @Test
    void limitsAreAccepted() {
        assertThat(PageQuery.of(PageQuery.PAGE_MAX, PageQuery.SIZE_MAX)).isEqualTo(new PageQuery(PageQuery.PAGE_MAX, 100));
        assertThat(PageQuery.of(0, 1)).isEqualTo(new PageQuery(0, 1));
    }

    @Test
    void outOfRangeGivesOneErrorPerParameter() {
        assertThatThrownBy(() -> PageQuery.of(-1, 101))
                .isInstanceOfSatisfying(InvalidInputException.class, ex -> assertThat(ex.errors())
                        .extracting(FieldError::field, FieldError::code)
                        .containsExactly(
                                Tuple.tuple("page", FieldCode.OUT_OF_RANGE),
                                Tuple.tuple("size", FieldCode.OUT_OF_RANGE)));
        assertThatThrownBy(() -> PageQuery.of(PageQuery.PAGE_MAX + 1, 0)).isInstanceOf(InvalidInputException.class);
    }

    @Test
    void theLastPageStaysWithinAnInt() {
        assertThat((long) PageQuery.PAGE_MAX * PageQuery.SIZE_MAX).isLessThanOrEqualTo(Integer.MAX_VALUE);
    }
}
