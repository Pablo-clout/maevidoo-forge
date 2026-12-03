# maevidoo-forge

A developer recipe book, built with the forge agentic framework.

## Requirements

- JDK 25 (the backend build stops with a clear message on an older JDK)
- Node.js and npm (Angular app)

## Run

```sh
mvn -f backend/pom.xml spring-boot:run   # API on http://localhost:8080
npm --prefix frontend start              # app on http://localhost:4200
```

Tests: `mvn -f backend/pom.xml verify` and `npm --prefix frontend test`.
