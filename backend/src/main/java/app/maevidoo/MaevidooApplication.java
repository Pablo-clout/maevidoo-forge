package app.maevidoo;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/** Point d'entrée de l'API Maevidoo : démarre Spring Boot. */
@SpringBootApplication
public class MaevidooApplication {

    public static void main(String[] args) {
        SpringApplication.run(MaevidooApplication.class, args);
    }
}
