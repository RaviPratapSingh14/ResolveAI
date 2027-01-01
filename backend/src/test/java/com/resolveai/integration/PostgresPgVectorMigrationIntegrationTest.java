package com.resolveai.integration;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.ai.document.Document;
import org.springframework.ai.embedding.Embedding;
import org.springframework.ai.embedding.EmbeddingModel;
import org.springframework.ai.embedding.EmbeddingRequest;
import org.springframework.ai.embedding.EmbeddingResponse;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.pgvector.PgVectorStore;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@Testcontainers(disabledWithoutDocker = true)
class PostgresPgVectorMigrationIntegrationTest {
    @Container
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("pgvector/pgvector:pg18")
            .withDatabaseName("resolveai_test")
            .withUsername("resolveai_test")
            .withPassword("integration-test-password");

    @Test
    void flywayCreatesKnowledgeSchemaAndPgvectorWorksOnPostgres() {
        Flyway.configure()
                .dataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())
                .locations("classpath:db/migration")
                .load()
                .migrate();

        JdbcTemplate jdbc = new JdbcTemplate(new DriverManagerDataSource(
                POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword()));
        Integer vectorExtension = jdbc.queryForObject(
                "SELECT count(*) FROM pg_extension WHERE extname = 'vector'", Integer.class);
        Integer schemaTables = jdbc.queryForObject("""
                SELECT count(*) FROM information_schema.tables
                WHERE table_schema = 'public'
                  AND table_name IN (
                    'organizations', 'users', 'tickets', 'messages', 'ai_analyses',
                    'audit_logs', 'knowledge_documents', 'resolveai_kb_vectors'
                  )
                """, Integer.class);
        Integer relationalForeignKeys = jdbc.queryForObject("""
                SELECT count(*) FROM pg_constraint
                WHERE contype = 'f'
                  AND conrelid IN ('users'::regclass, 'tickets'::regclass, 'messages'::regclass)
                """, Integer.class);
        Double distance = jdbc.queryForObject("SELECT '[1,0,0]'::vector <=> '[1,0,0]'::vector", Double.class);

        assertEquals(1, vectorExtension);
        assertEquals(8, schemaTables);
        assertEquals(4, relationalForeignKeys);
        assertEquals(0.0, distance, 0.00001);

        UUID organizationId = UUID.randomUUID();
        UUID otherOrganizationId = UUID.randomUUID();
        String documentId = UUID.randomUUID().toString();
        String ownChunkId = UUID.randomUUID().toString();
        String otherChunkId = UUID.randomUUID().toString();
        PgVectorStore vectorStore = PgVectorStore.builder(jdbc, new DeterministicEmbeddingModel())
                .vectorTableName("resolveai_kb_vectors")
                .dimensions(768)
                .build();
        vectorStore.add(List.of(
                new Document(ownChunkId, "Refunds can be requested within 30 days.", Map.of(
                        "organizationId", organizationId.toString(), "documentId", documentId, "fileName", "refunds.txt")),
                new Document(otherChunkId, "Private policy from another tenant.", Map.of(
                        "organizationId", otherOrganizationId.toString(), "documentId", UUID.randomUUID().toString(), "fileName", "private.txt"))));

        List<Document> ownResults = vectorStore.similaritySearch(SearchRequest.builder()
                .query("refund")
                .topK(5)
                .similarityThreshold(0.0)
                .filterExpression("organizationId == '" + organizationId + "'")
                .build());

        assertEquals(1, ownResults.size());
        assertEquals("refunds.txt", ownResults.get(0).getMetadata().get("fileName"));
        vectorStore.delete("organizationId == '" + organizationId + "' && documentId == '" + documentId + "'");
        assertTrue(vectorStore.similaritySearch(SearchRequest.builder()
                .query("refund")
                .topK(5)
                .similarityThreshold(0.0)
                .filterExpression("organizationId == '" + organizationId + "'")
                .build()).isEmpty());
    }

    private static final class DeterministicEmbeddingModel implements EmbeddingModel {
        @Override
        public float[] embed(Document document) {
            return vector();
        }

        @Override
        public EmbeddingResponse call(EmbeddingRequest request) {
            List<Embedding> embeddings = request.getInstructions().stream()
                    .map(ignored -> new Embedding(vector(), 0))
                    .toList();
            return new EmbeddingResponse(embeddings);
        }

        @Override
        public int dimensions() {
            return 768;
        }

        private static float[] vector() {
            float[] vector = new float[768];
            vector[0] = 1.0f;
            return vector;
        }
    }
}
