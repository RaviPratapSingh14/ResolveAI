# Safe pgvector enablement for ResolveAI

## Verified current database

The running `resolveai-postgres` container uses `postgres:16-alpine` and the Compose volume `resolveai_postgres_data`, mounted at `/var/lib/postgresql/data`. Read-only checks confirmed that `vector` is neither available nor installed in `resolveai_db`.

Compose is now configured to use `pgvector/pgvector:0.8.7-pg16-trixie` with the same PostgreSQL 16 major version and the same explicit volume name. This is configuration only: no container, database, extension, or volume has been changed by this work.

## Required migration before the next deployment start

1. Schedule a maintenance window and stop application writes.
2. Take a logical `pg_dump` backup, verify it can be listed, and record `docker volume inspect resolveai_postgres_data` plus the current container configuration.
3. Ensure the untracked `.env` uses the credentials that currently work for this existing volume. Changing `POSTGRES_PASSWORD` in Compose does **not** rotate a password stored in an initialized database.
4. Recreate only the PostgreSQL container using the pgvector image. Keep service name `postgres`, PostgreSQL 16, port mapping `5434:5432`, and volume `resolveai_postgres_data:/var/lib/postgresql/data`. Never run `docker compose down -v` or remove/reinitialize the volume.
5. Start the app profile. Flyway baseline V1 and migration V2 install the extension and create the knowledge/vector tables. The database role must be allowed to create extensions. Verify `/actuator/health/readiness`, `pg_extension`, and the migration history.
6. Verify document upload, vector retrieval scoped to an organization, and document deletion before resuming writes.

If PostgreSQL does not start, stop the new container and restore the prior image against the same volume. If the extension migration has run, do not downgrade or remove extension catalog objects in place. Restore the verified logical backup into a clean PostgreSQL 16 pgvector database, validate it, then switch over. Retain the backup until all checks pass.

Flyway owns the additive knowledge/RAG schema (`V2__knowledge_and_pgvector.sql`). Flyway baselines the existing Hibernate-managed schema at version 1; production Hibernate uses `ddl-auto:validate` and does not mutate the schema. New schema changes should be versioned through Flyway. The Spring AI vector-store auto-initializer remains disabled, and `remove-existing-vector-store-table` remains false.
