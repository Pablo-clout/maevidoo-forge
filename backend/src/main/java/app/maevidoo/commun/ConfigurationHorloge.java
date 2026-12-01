package app.maevidoo.commun;

import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** L'horloge de l'application, en UTC : injectée partout où une date est posée (testable). */
@Configuration
class ConfigurationHorloge {

    @Bean
    Clock horloge() {
        return Clock.systemUTC();
    }
}
