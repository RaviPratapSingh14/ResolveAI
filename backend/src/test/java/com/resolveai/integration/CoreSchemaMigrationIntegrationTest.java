package com.resolveai.integration;

import com.resolveai.ai.entity.AiAnalysis;
import com.resolveai.audit.entity.AuditLog;
import com.resolveai.conversation.entity.Message;
import com.resolveai.conversation.entity.MessageType;
import com.resolveai.organization.entity.Organization;
import com.resolveai.organization.entity.SubscriptionTier;
import com.resolveai.ticket.entity.Sentiment;
import com.resolveai.ticket.entity.Ticket;
import com.resolveai.ticket.entity.TicketCategory;
import com.resolveai.ticket.entity.TicketPriority;
import com.resolveai.ticket.entity.TicketStatus;
import com.resolveai.user.entity.Role;
import com.resolveai.user.entity.User;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationVersion;
import org.hibernate.boot.MetadataSources;
import org.hibernate.boot.registry.StandardServiceRegistry;
import org.hibernate.boot.registry.StandardServiceRegistryBuilder;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@Testcontainers(disabledWithoutDocker = true)
class CoreSchemaMigrationIntegrationTest {
    private static final String USERNAME = "resolveai_test";
    private static final String PASSWORD = "integration-test-password";

    @Container
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("pgvector/pgvector:pg18")
            .withDatabaseName("resolveai_core_fresh")
            .withUsername(USERNAME)
            .withPassword(PASSWORD);

    @Test
    void freshSchemaAddsEnumChecksAndPreservesKnowledgeData() throws SQLException {
        DataSource dataSource = dataSource("resolveai_core_fresh");
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        migrateToVersionTwo(dataSource);
        List<String> knowledgeRows = insertKnowledgeFixtures(jdbc);

        migrateToLatest(dataSource);

        assertEquals(knowledgeRows, readKnowledgeFixtures(jdbc));
        assertEquals("0", jdbc.queryForObject("""
                SELECT column_default FROM information_schema.columns
                WHERE table_schema = 'public'
                  AND table_name = 'knowledge_documents'
                  AND column_name = 'chunk_count'
                """, String.class));
        assertEquals(10, enumConstraintCount(jdbc));
        assertEnumValuesAndRejections(jdbc);
    }

    @Test
    void legacyHibernateSchemaAddsNoDuplicateChecksAndPreservesKnowledgeData() throws SQLException {
        createDatabase("resolveai_core_legacy");
        DataSource dataSource = dataSource("resolveai_core_legacy");
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        migrateToVersionTwo(dataSource);
        List<String> knowledgeRows = insertKnowledgeFixtures(jdbc);
        createHibernateCoreSchema(dataSource);

        assertEquals(10, enumConstraintCount(jdbc));
        migrateToLatest(dataSource);

        assertEquals(10, enumConstraintCount(jdbc));
        assertEquals(knowledgeRows, readKnowledgeFixtures(jdbc));
        assertEquals("0", jdbc.queryForObject("""
                SELECT column_default FROM information_schema.columns
                WHERE table_schema = 'public'
                  AND table_name = 'knowledge_documents'
                  AND column_name = 'chunk_count'
                """, String.class));
        assertEnumValuesAndRejections(jdbc);
    }

    private static DataSource dataSource(String database) {
        String jdbcUrl = POSTGRES.getJdbcUrl().replace(
                "/" + POSTGRES.getDatabaseName(), "/" + database);
        DriverManagerDataSource dataSource = new DriverManagerDataSource();
        dataSource.setDriverClassName("org.postgresql.Driver");
        dataSource.setUrl(jdbcUrl);
        dataSource.setUsername(USERNAME);
        dataSource.setPassword(PASSWORD);
        return dataSource;
    }

    private static void createDatabase(String database) throws SQLException {
        try (Connection connection = POSTGRES.createConnection("");
             Statement statement = connection.createStatement()) {
            statement.execute("CREATE DATABASE " + database);
        }
    }

    private static void migrateToVersionTwo(DataSource dataSource) {
        Flyway.configure()
                .dataSource(dataSource)
                .locations("classpath:db/migration")
                .target(MigrationVersion.fromVersion("2"))
                .load()
                .migrate();
    }

    private static void migrateToLatest(DataSource dataSource) {
        Flyway.configure()
                .dataSource(dataSource)
                .locations("classpath:db/migration")
                .load()
                .migrate();
    }

    private static void createHibernateCoreSchema(DataSource dataSource) {
        StandardServiceRegistry registry = new StandardServiceRegistryBuilder()
                .applySetting("hibernate.connection.datasource", dataSource)
                .applySetting("hibernate.dialect", "org.hibernate.dialect.PostgreSQLDialect")
                .applySetting("hibernate.hbm2ddl.auto", "create")
                .applySetting("hibernate.physical_naming_strategy",
                        "org.hibernate.boot.model.naming.CamelCaseToUnderscoresNamingStrategy")
                .build();
        try {
            new MetadataSources(registry)
                    .addAnnotatedClass(Organization.class)
                    .addAnnotatedClass(User.class)
                    .addAnnotatedClass(Ticket.class)
                    .addAnnotatedClass(Message.class)
                    .addAnnotatedClass(AiAnalysis.class)
                    .addAnnotatedClass(AuditLog.class)
                    .buildMetadata()
                    .buildSessionFactory()
                    .close();
        } finally {
            StandardServiceRegistryBuilder.destroy(registry);
        }
    }

    private static List<String> insertKnowledgeFixtures(JdbcTemplate jdbc) {
        UUID organizationId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        UUID documentId = UUID.randomUUID();
        UUID vectorId = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO knowledge_documents
                    (id, organization_id, uploaded_by_user_id, file_name, media_type,
                     size_bytes, status, chunk_count, created_at, updated_at)
                VALUES (?, ?, ?, 'migration-review.txt', 'text/plain', 41, 'READY', 1, now(), now())
                """, documentId, organizationId, userId);
        jdbc.update("""
                INSERT INTO resolveai_kb_vectors (id, content, metadata, embedding)
                VALUES (?, 'keep this vector', '{"organizationId":"migration-review"}'::json, ?::vector)
                """, vectorId, vectorLiteral());
        return readKnowledgeFixtures(jdbc);
    }

    private static List<String> readKnowledgeFixtures(JdbcTemplate jdbc) {
        return List.of(
                jdbc.queryForObject("""
                        SELECT id::text || '|' || organization_id::text || '|' ||
                               uploaded_by_user_id::text || '|' || file_name || '|' ||
                               media_type || '|' || size_bytes::text || '|' || status || '|' ||
                               chunk_count::text || '|' || coalesce(error_message, '')
                        FROM knowledge_documents
                        WHERE file_name = 'migration-review.txt'
                        """, String.class),
                jdbc.queryForObject("""
                        SELECT id::text || '|' || content || '|' || metadata::text || '|' || embedding::text
                        FROM resolveai_kb_vectors
                        WHERE content = 'keep this vector'
                        """, String.class));
    }

    private static String vectorLiteral() {
        StringBuilder vector = new StringBuilder("[1");
        for (int i = 1; i < 768; i++) {
            vector.append(",0");
        }
        return vector.append(']').toString();
    }

    private static int enumConstraintCount(JdbcTemplate jdbc) {
        return jdbc.queryForObject("""
                SELECT count(*) FROM pg_constraint
                WHERE contype = 'c'
                  AND conrelid IN (
                    'organizations'::regclass, 'users'::regclass, 'tickets'::regclass,
                    'messages'::regclass, 'ai_analyses'::regclass
                  )
                """, Integer.class);
    }

    private static void assertEnumValuesAndRejections(JdbcTemplate jdbc) {
        UUID organizationId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        UUID ticketId = UUID.randomUUID();
        UUID messageId = UUID.randomUUID();
        UUID analysisId = UUID.randomUUID();

        jdbc.update("""
                INSERT INTO organizations (id, name, slug, tier, created_at, updated_at)
                VALUES (?, 'Enum test', ?, 'STARTER', now(), now())
                """, organizationId, "enum-" + organizationId);
        jdbc.update("""
                INSERT INTO users
                    (id, organization_id, email, password_hash, first_name, last_name,
                     role, is_active, created_at, updated_at)
                VALUES (?, ?, ?, 'hash', 'Enum', 'Test', 'ADMIN', true, now(), now())
                """, userId, organizationId, userId + "@example.invalid");
        jdbc.update("""
                INSERT INTO tickets
                    (id, organization_id, ticket_number, title, description, status,
                     priority, category, customer_id, created_at, updated_at)
                VALUES (?, ?, ?, 'Enum test', 'Description', 'OPEN', 'LOW', 'GENERAL',
                        ?, now(), now())
                """, ticketId, organizationId, "ENUM-" + ticketId, userId);
        jdbc.update("""
                INSERT INTO messages
                    (id, ticket_id, organization_id, sender_id, message_type, body,
                     is_internal, created_at)
                VALUES (?, ?, ?, ?, 'CUSTOMER_MESSAGE', 'Message', false, now())
                """, messageId, ticketId, organizationId, userId);
        jdbc.update("""
                INSERT INTO ai_analyses
                    (id, organization_id, ticket_id, summary, sentiment, recommended_priority,
                     priority_rationale, predicted_category, suggested_reply, model_name,
                     ai_generated, created_at, updated_at)
                VALUES (?, ?, ?, 'Summary', 'NEUTRAL', 'LOW', 'Rationale', 'GENERAL',
                        'Reply', 'test', false, now(), now())
                """, analysisId, organizationId, ticketId);

        assertValues(jdbc, "organizations", "tier", organizationId, enumNames(SubscriptionTier.values()));
        assertValues(jdbc, "users", "role", userId, enumNames(Role.values()));
        assertValues(jdbc, "tickets", "status", ticketId, enumNames(TicketStatus.values()));
        assertValues(jdbc, "tickets", "priority", ticketId, enumNames(TicketPriority.values()));
        assertValues(jdbc, "tickets", "category", ticketId, enumNames(TicketCategory.values()));
        assertValues(jdbc, "tickets", "sentiment", ticketId, enumNames(Sentiment.values()));
        assertValues(jdbc, "messages", "message_type", messageId, enumNames(MessageType.values()));
        assertValues(jdbc, "ai_analyses", "sentiment", analysisId, enumNames(Sentiment.values()));
        assertValues(jdbc, "ai_analyses", "recommended_priority", analysisId,
                enumNames(TicketPriority.values()));
        assertValues(jdbc, "ai_analyses", "predicted_category", analysisId,
                enumNames(TicketCategory.values()));
    }

    private static List<String> enumNames(Enum<?>[] values) {
        return java.util.Arrays.stream(values).map(Enum::name).toList();
    }

    private static void assertValues(
            JdbcTemplate jdbc, String table, String column, UUID id, List<String> allowedValues) {
        String sql = "UPDATE " + table + " SET " + column + " = ? WHERE id = ?";
        for (String value : allowedValues) {
            assertEquals(1, jdbc.update(sql, value, id), table + "." + column + " should accept " + value);
        }
        assertThrows(DataIntegrityViolationException.class,
                () -> jdbc.update(sql, "NOT_A_VALID_ENUM_VALUE", id),
                table + "." + column + " should reject invalid enum values");
    }
}
