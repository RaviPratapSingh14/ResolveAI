package com.resolveai;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.ActiveProfiles;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class ResolveAiApplicationTests {

    @Autowired
    private TestRestTemplate restTemplate;

    @Autowired
    private Environment environment;

    @Test
    void applicationStartsServesRequestsAndShutsDownWithTheTestContext() {
        ResponseEntity<String> response = restTemplate.getForEntity("/api/v1/ping", String.class);
        ResponseEntity<String> apiDocs = restTemplate.getForEntity("/v3/api-docs", String.class);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(HttpStatus.OK, apiDocs.getStatusCode());
        assertTrue(apiDocs.getBody() != null && apiDocs.getBody().contains("\"openapi\""));
        assertEquals("resolveai_kb_vectors",
                environment.getProperty("spring.ai.vectorstore.pgvector.table-name"));
        assertEquals("768", environment.getProperty("spring.ai.vectorstore.pgvector.dimensions"));
        assertEquals("false",
                environment.getProperty("spring.ai.vectorstore.pgvector.initialize-schema"));
    }

    @Test
    void actuatorHealthAndProbeEndpointsAreAvailable() {
        assertEquals(HttpStatus.OK, restTemplate.getForEntity("/actuator/health", String.class).getStatusCode());
        assertEquals(HttpStatus.OK, restTemplate.getForEntity("/actuator/health/liveness", String.class).getStatusCode());
        assertEquals(HttpStatus.OK, restTemplate.getForEntity("/actuator/health/readiness", String.class).getStatusCode());
    }
}
