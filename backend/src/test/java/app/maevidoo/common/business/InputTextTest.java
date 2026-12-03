package app.maevidoo.common.business;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class InputTextTest {

    @Test
    void trimStripsSpacesAroundLikeJavaScript() {
        assertThat(InputText.trim(" \t Œufs ﻿\n")).isEqualTo("Œufs");
        assertThat(InputText.trim("  a  b  ")).isEqualTo("a  b");
        assertThat(InputText.trim(null)).isNull();
        assertThat(InputText.trim("   ")).isEmpty();
    }

    @Test
    void cleanAlsoReducesInnerSpaces() {
        assertThat(InputText.clean("  Été \t  rapide ")).isEqualTo("Été rapide");
        assertThat(InputText.clean("huile  d'olive")).isEqualTo("huile d'olive");
        assertThat(InputText.clean(null)).isNull();
    }
}
