# ResolveAI on Render

This guide prepares the backend for a first Render deployment with Java 17, Spring Boot 3.5, Docker, and Render PostgreSQL 18. It does not deploy services or move data.

## Render service configuration

Create a **Web Service** from the repository and configure:

| Setting | Value |
| --- | --- |
| Runtime | Docker |
| Root Directory | `backend` |
| Dockerfile Path | `./Dockerfile` |
| Docker Build Context | `backend` (the root directory) |
| Branch | The reviewed deployment branch |
| Region | Same region as the Render Postgres database |
| Pre-Deploy Command | Leave empty; Flyway runs at application startup |
| Health Check Path | `/actuator/health/readiness` |

The Dockerfile builds and runs on Eclipse Temurin Java 17, and runs the application as the unprivileged `resolveai` user. Render supplies `PORT` to the container. Spring binds to `0.0.0.0` and uses `${PORT:8081}`; local development continues to use port `8081` when `PORT` is unset.

The Actuator base health path is `/actuator/health`. Probe paths are `/actuator/health/liveness` and `/actuator/health/readiness`. The readiness group includes the database, so a missing or unavailable database prevents the service from becoming ready. These paths are publicly accessible and return no detailed component information.

## PostgreSQL 18 database

1. In Render, create a PostgreSQL database. Select PostgreSQL **18**, a region matching the web service, and a paid plan for any deployment that must retain data.
2. Wait until the database is available. Use its **internal** hostname and port `5432` for the web service.
3. Copy the database name, username, password, and internal hostname into the web service variables below. Keep credentials in Render environment variables; do not place them in source control.
4. Render Postgres supports pgvector on PostgreSQL 13 and later. The existing Flyway V2 migration enables `vector`, `hstore`, and `uuid-ossp`, and creates the existing 768-dimension `resolveai_kb_vectors` table and HNSW cosine index with `IF NOT EXISTS`. It does not drop or replace that table or its vectors. Migration V3 creates the core relational tables and indexes if absent. It avoids duplicating equivalent Hibernate foreign keys; newly added foreign keys are `NOT VALID` so historic orphan rows cannot block a first migration, while new writes are checked. Audit and validate any such historic data separately before relying on those relationships.
5. Before a real deployment, verify the complete Flyway sequence against a disposable PostgreSQL 18 database with pgvector. Do not point this first-run migration at an existing production database until its schema and Flyway history have been reviewed and backed up.

Render documents PostgreSQL 18 as the default for new Postgres databases and lists pgvector as a supported extension. See [Render Postgres creation and connection](https://render.com/docs/postgresql-creating-connecting) and [supported extensions](https://render.com/docs/postgresql-extensions).

## Environment variables

Set these on the Render web service. Use the database's internal connection details, not a URL pasted into source files.

| Variable | Value |
| --- | --- |
| `SPRING_PROFILES_ACTIVE` | `prod` |
| `DB_HOST` | Render Postgres internal hostname |
| `DB_PORT` | `5432` |
| `DB_NAME` | Database name shown in Render |
| `DB_USER` | Database user shown in Render |
| `DB_PASSWORD` | Database password from Render; mark as secret |
| `JWT_SECRET` | Unique random secret, at least 32 UTF-8 bytes; mark as secret |
| `CORS_ALLOWED_ORIGINS` | Exact HTTPS origin(s) of the deployed frontend, comma separated |
| `DB_POOL_SIZE` | `5` for an initial small deployment |
| `DB_POOL_MIN_IDLE` | `1` |
| `OPENAPI_ENABLED` | `false` |
| `GEMINI_ENABLED` | `true` only if Gemini is configured; otherwise `false` |
| `GEMINI_API_KEY` | Optional Gemini API key; mark as secret |

Do not set `PORT` manually for the normal Render web service setup; Render supplies it. The application defaults to `8081` only when `PORT` is absent. Generate a JWT secret locally with `openssl rand -base64 48`, then paste the result directly into the Render secret field. Never commit or share it.

Knowledge document ingestion is disabled by default. The configured embedding is still `text-embedding-004`; do not enable ingestion or change the model/vector table until a supported embedding migration and compatibility validation are complete. Existing knowledge documents and vectors are preserved.

## Deployment steps

1. Review the proposed migration sequence, especially V3, against all entity mappings and the current database history. Take and verify a database backup before any deployment that can target existing data.
2. Build and test the backend locally with Java 17. Build the Docker image from the `backend` directory and check that the final image starts as the non-root `resolveai` user.
3. Create the Render Postgres 18 database and web service in the same region. Enter the environment variables above using Render's secret fields for credentials.
4. Set the health check path to `/actuator/health/readiness` and deploy the reviewed branch.
5. Review deploy logs for Flyway validation/migration success and Hibernate schema validation. Do not manually run migrations against a production database as part of this preparation.
6. Check `https://<service>.onrender.com/actuator/health`, `/actuator/health/liveness`, and `/actuator/health/readiness`; each should return HTTP 200 after startup.
7. Verify registration/login, authenticated API access, CORS from the expected frontend origin, and knowledge upload rejection while ingestion remains disabled. Do not test uploads using customer documents.

## Free-plan limits

Render Free is suitable for a temporary preview, not a production customer-support service:

- Free web services spin down after 15 minutes without inbound traffic; the next request can wait about a minute for startup.
- Free web services have ephemeral filesystems, so local uploads disappear on restart, spin-down, or deploy. Keep application uploads out of the container filesystem.
- Free Postgres has a 1 GB storage limit, one active Free database per workspace, no backups or managed connection pooling, and expires 30 days after creation. After expiry it is inaccessible; there is a 14-day upgrade grace period before deletion.
- Render grants 750 Free web-service instance hours per workspace per calendar month. Exhausting the allowance suspends Free web services until the next month.
- Render may restart or perform maintenance on Free Postgres at any time.

Use paid compute and paid Postgres with backups before storing real customer or ticket data. See [Render Free plan limits](https://render.com/docs/free).
