# Safe pgvector enablement for ResolveAI

## Verified current database

The running `resolveai-postgres` container uses `postgres:16-alpine` and the Compose volume `resolveai_postgres_data`, mounted at `/var/lib/postgresql/data`. Read-only checks confirmed that `vector` is neither available nor installed in `resolveai_db`.

Compose is now configured to use `pgvector/pgvector:0.8.7-pg16-trixie` with the same PostgreSQL 16 major version and the same explicit volume name. This is configuration only: no container, database, extension, or volume has been changed by this work.

## Required migration before the next deployment start

1. Schedule a maintenance window and stop application writes.
2. Take a logical `pg_dump` backup, verify it can be listed, and record `docker volume inspect resolveai_postgres_data` plus the current container configuration.
3. Ensure the untracked `.env` uses the credentials that currently work for this existing volume. Changing `POSTGRES_PASSWORD` in Compose does **not** rotate a password stored in an initialized database.
4. Recreate only the PostgreSQL container using the pgvector image. Keep service name `postgres`, PostgreSQL 16, port mapping `5434:5432`, and volume `resolveai_postgres_data:/var/lib/postgresql/data`. Never run `docker compose down -v` or remove/reinitialize the volume.
5. Start the app profile. Flyway V1–V4 install the extensions, create knowledge/vector tables, add core tables and enum constraints, and align the knowledge-document default. The database role must be allowed to create extensions. Verify `/actuator/health/readiness`, `pg_extension`, and migration history version 4.
6. Verify document upload, vector retrieval scoped to an organization, and document deletion before resuming writes.

If PostgreSQL does not start, stop the new container and restore the prior image against the same volume. If the extension migration has run, do not downgrade or remove extension catalog objects in place. Restore the verified logical backup into a clean PostgreSQL 16 pgvector database, validate it, then switch over. Retain the backup until all checks pass.

Flyway owns the schema. V1 is the legacy baseline, V2 owns the additive knowledge/pgvector schema, V3 creates core JPA tables and indexes for fresh databases while preserving existing Hibernate-created tables, and V4 applies the JPA enum checks and aligns the `knowledge_documents.chunk_count` default. V4 uses Hibernate's generated enum-constraint names and skips constraints already created by Hibernate. Its `SET DEFAULT 0` changes future insert behavior only; it does not rewrite existing knowledge-document rows.

The Hibernate mappings store enums as strings. V4 constrains `organizations.tier` to `STARTER`, `PROFESSIONAL`, `ENTERPRISE`; `users.role` to `ADMIN`, `AGENT`, `CUSTOMER`; ticket `status` to `OPEN`, `IN_PROGRESS`, `WAITING_FOR_CUSTOMER`, `RESOLVED`, `CLOSED`; ticket `priority` and AI `recommended_priority` to `LOW`, `MEDIUM`, `HIGH`, `URGENT`; ticket `category` and AI `predicted_category` to `BILLING`, `TECHNICAL`, `ACCOUNT`, `SECURITY`, `FEATURE_REQUEST`, `GENERAL`; ticket and AI `sentiment` to `POSITIVE`, `NEUTRAL`, `NEGATIVE`, `FRUSTRATED`, `URGENT`; and `messages.message_type` to `CUSTOMER_MESSAGE`, `AGENT_REPLY`, `INTERNAL_NOTE`, `SYSTEM_EVENT`.

Knowledge ingestion and search both default to disabled in `application.yml`. The `resolveai.knowledge.ingestion.enabled` gate prevents uploads and worker/vector indexing before persistence; `resolveai.knowledge.search.enabled` prevents RAG and assistant retrieval from invoking the retired embedding model. Production inherits these false defaults unless explicitly overridden. Enable either path only after the embedding model migration and vector reindex are validated.

Flyway core and the PostgreSQL database module are pinned together at 13.15.0. The Flyway 13.15.0 release is the latest release documented as of this review, and Redgate's supported-databases page lists PostgreSQL 18 as supported. Production Hibernate uses `ddl-auto:validate` and does not mutate the schema. New schema changes should be versioned through Flyway. The Spring AI vector-store auto-initializer remains disabled, and `remove-existing-vector-store-table` remains false.
