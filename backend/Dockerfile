FROM maven:3.10.3-eclipse-temurin-17-alpine AS build
WORKDIR /workspace
COPY pom.xml ./pom.xml
COPY src ./src
RUN mvn -B -DskipTests package

FROM eclipse-temurin:17-jre-alpine-3.24
RUN apk add --no-cache curl \
    && addgroup -S resolveai \
    && adduser -S resolveai -G resolveai
WORKDIR /app
COPY --from=build --chown=resolveai:resolveai /workspace/target/resolveai-backend-1.0.0-SNAPSHOT.jar /app/resolveai.jar
USER resolveai:resolveai
EXPOSE 8081
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75.0", "-XX:+ExitOnOutOfMemoryError", "-jar", "/app/resolveai.jar"]
