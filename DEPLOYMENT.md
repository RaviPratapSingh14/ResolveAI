# ResolveAI deployment guide

## Runtime layout

The application remains a modular Spring Boot monolith with a static React frontend. Docker Compose runs PostgreSQL/pgvector, the backend, and Nginx. Redis is intentionally omitted: the current architecture has no Redis-backed cache, session, queue, or lock requirement.

The PostgreSQL container listens on **5432** internally. Compose publishes it on **127.0.0.1:5434** for macOS tools and direct local backend development. The backend container uses `postgres:5432`; a backend process running directly on macOS uses `localhost:5434`. The browser uses relative `/api/v1` URLs, and Nginx proxies `/api/` to the backend service.

## Configuration and secrets

Copy `.env.example` to an untracked `.env`; replace each placeholder. Never commit `.env` or production credentials. Use a distinct PostgreSQL volume name per production environment rather than sharing local development data.

Required deployment settings:

| Variable | Purpose |
| --- | --- |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD` | PostgreSQL database and credentials |
| `JWT_SECRET` | HMAC signing key; provide at least 32 random UTF-8 bytes |
| `CORS_ALLOWED_ORIGINS` | Comma-separated browser origins; exact HTTPS origin(s), no wildcard |
| `POSTGRES_VOLUME_NAME` | Persistent Docker volume name |

`GEMINI_API_KEY` is optional. Without it, the backend starts in fallback mode and labels assistant responses accordingly; Gemini generation and knowledge-base answer generation are unavailable. Optional settings also include `GEMINI_MODEL`, `GEMINI_EMBEDDING_MODEL`, `GEMINI_ENABLED`, `GEMINI_TIMEOUT_SECONDS`, `RAG_SIMILARITY_THRESHOLD`, `DB_POOL_SIZE`, `OPENAPI_ENABLED`, `FRONTEND_HOST_PORT`, and `POSTGRES_HOST_PORT`. Production OpenAPI and Swagger are disabled unless `OPENAPI_ENABLED=true`.

For an existing local database volume, `DB_PASSWORD` must match the password already stored in that database. Setting a new `POSTGRES_PASSWORD` environment value does not rotate credentials in an initialized data directory; rotate the database password deliberately and update the secret store in a separate controlled step.

## Local development on macOS

Use JDK 17 for both the shell and Maven. To select the installed JDK for the current zsh session:

```sh
export JAVA_HOME=$(/usr/libexec/java_home -v 17)
export PATH="$JAVA_HOME/bin:$PATH"
java -version
javac -version
mvn -version
```

Confirm all three version commands report Java 17 before building. Maven uses `JAVA_HOME` as its runtime. To make the selection persistent, add the two `export` lines to `~/.zshrc` and open a new terminal.

1. Configure an untracked `.env` with local PostgreSQL credentials. If using the existing volume, keep its current database password.
2. Read and follow the backup-first [pgvector migration guide](backend/docs/pgvector-migration.md) before starting PostgreSQL after the image change. The configured image is PostgreSQL 16 with pgvector and the existing volume name is explicit.
3. Start only the database with `docker compose up -d postgres`. It is reachable from macOS at `localhost:5434`.
4. Maven does not automatically load `.env`. Use the backend helper to load local values into the Maven process, select Java 17, set the direct-from-macOS database address, and check `JWT_SECRET` without printing it:

   ```sh
   cd ~/resolveai/backend
   bash ./run-local.sh
   ```

   Keep the terminal running while using the app. If `.env` or a valid `JWT_SECRET` is missing, the helper prints a safe configuration error and exits. Keep `.env` untracked and never paste its contents into logs or chat.
5. In another terminal, run `npm ci` and `npm run dev` from `frontend/`. Vite serves on port 5173 and proxies API requests to the local dev backend at `http://localhost:8081`.

The default `docker compose up` still starts PostgreSQL only; backend and frontend are in the `app` profile.

## Docker build and Compose deployment

After configuration and the required database backup/migration:

```sh
docker compose --profile app build
docker compose --profile app up -d
docker compose ps
docker compose logs --tail=100 backend frontend postgres
```

Compose sets `SPRING_PROFILES_ACTIVE=prod`, `DB_HOST=postgres`, and `DB_PORT=5432` for the backend. It publishes the frontend on loopback by default (`127.0.0.1:5173`) and PostgreSQL on loopback port 5434. Keep these loopback bindings when placing a TLS reverse proxy on the host. Do not expose the database or the internal backend port publicly. Set `CORS_ALLOWED_ORIGINS` to the actual frontend origin. TLS termination, domain DNS, firewall policy, and certificate renewal belong at the cloud load balancer or reverse proxy.

The frontend container is a non-root Nginx image with SPA fallback, same-origin API proxying, response security headers, and a health endpoint. The backend runs as a non-root user. PostgreSQL data is persisted in the named volume and never removed by normal `up`/`down` operations. Do not use `docker compose down -v` for deployment.

## Database migrations

Flyway owns versioned additive knowledge/RAG schema changes. V1 marks the existing Hibernate-managed schema baseline; V2 installs pgvector and creates the knowledge and vector tables. Production Hibernate uses `ddl-auto:validate`, so startup does not mutate the schema. Review live database coverage and add migrations for every legacy table/index/constraint before adopting a migration-only policy.

The pgvector image change is same-major-version (PostgreSQL 16) and retains the verified `resolveai_postgres_data` volume. It is still a database migration: take and verify a backup before recreating the PostgreSQL container. The extension and V2 DDL run on backend startup. Keep the configured vector-store destructive option disabled.

## Backup and restore

Create a compressed logical backup. Replace the database name and role with deployment values:

```sh
docker compose exec -T postgres pg_dump -U resolveai -d resolveai_db -Fc > resolveai-$(date +%Y%m%d-%H%M%S).dump
pg_restore --list resolveai-YYYYMMDD-HHMMSS.dump
```

Keep backups encrypted, access-controlled, and outside the Compose volume. Test restores regularly. Restore to a separate, empty PostgreSQL 16 pgvector database first; do not use `--clean` against the live database:

```sh
docker compose exec postgres createdb -U resolveai resolveai_restore
cat resolveai-YYYYMMDD-HHMMSS.dump | docker compose exec -T postgres pg_restore -U resolveai -d resolveai_restore --no-owner --no-privileges
```

Validate table counts, application reads, Flyway history, and vector extension availability before changing traffic. Retain the original volume and backup until the restore is accepted.

## Health, readiness, and API docs

- `/api/v1/ping` is a lightweight liveness response.
- `/actuator/health/liveness` reports process liveness.
- `/actuator/health/readiness` checks readiness and PostgreSQL connectivity, without exposing component details.
- `/swagger-ui.html` and `/v3/api-docs` are enabled in development. Production defaults to disabled; enable only in a controlled environment.

Structured Logstash JSON is enabled for the production profile. Every request gets a validated/generated `X-Request-ID`; request logs include method, path, status, duration, and that ID, not request bodies or credentials. Central error responses do not return internal exception messages.

## Deployment checklist

- [ ] Configure secrets in a platform secret manager; no committed credentials.
- [ ] Use a unique production DB volume and verified database password.
- [ ] Back up and verify restore before the PostgreSQL image/extension migration.
- [ ] Confirm PostgreSQL remains major version 16 for the existing volume upgrade.
- [ ] Confirm the Flyway V2 migration and pgvector extension completed.
- [ ] Set exact HTTPS CORS origin(s), DNS, TLS, and firewall rules.
- [ ] Keep DB and backend internal; publish only the TLS reverse proxy/frontend.
- [ ] Confirm backend/frontend/PostgreSQL health checks pass.
- [ ] Confirm JWT secret is strong and Gemini key is scoped and stored server-side.
- [ ] Confirm Swagger is disabled or access-restricted in production.
- [ ] Verify backups, retention, restore procedure, logs, and alerting.

## Security checklist

- [ ] Do not commit `.env`, Gemini keys, JWT keys, or production database credentials.
- [ ] Use at least 32 random bytes for `JWT_SECRET`; rotate through a planned invalidation window.
- [ ] Use HTTPS and exact CORS origins; do not configure wildcard origins with credentials.
- [ ] Keep secrets out of image layers, logs, URLs, and frontend build variables.
- [ ] Keep PostgreSQL and backend ports private; bind host development ports to loopback.
- [ ] Preserve organization-scoped authorization for tickets and knowledge documents.
- [ ] Keep upload size/type validation and never execute or render uploaded document content as HTML.
- [ ] Review dependency and container image security updates before release.
- [ ] Keep backups encrypted and limit access.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Backend cannot connect to PostgreSQL in Compose | Backend must use `DB_HOST=postgres`, `DB_PORT=5432`; `5434` is the macOS host port only. |
| Backend running directly on macOS cannot connect | Use `DB_HOST=localhost`, `DB_PORT=5434`, and the database's existing password. |
| `vector` extension or V2 migration fails | Confirm the `pgvector/pgvector` PostgreSQL 16 image is running and the migration role can create extensions. Keep the volume and restore backup; do not delete it. |
| Database container exits during first initialization | Ensure `DB_PASSWORD` is set. For an initialized volume, verify credentials against the database; environment changes do not rotate its password. |
| JWT startup failure | Set `JWT_SECRET` to at least 32 UTF-8 bytes. |
| Browser API calls fail with CORS | Set `CORS_ALLOWED_ORIGINS` to exact scheme/host/port; same-origin Nginx requests normally need no cross-origin access. |
| Compose frontend cannot reach API | Check backend health and Nginx `/api/` proxy target `backend:8081`. |
| RAG upload is marked failed | Check Gemini embedding credentials, pgvector readiness, Flyway version 2, and backend logs by request ID. |
| Swagger returns 404 in production | Set `OPENAPI_ENABLED=true` only in a controlled environment, then restart the backend. |
