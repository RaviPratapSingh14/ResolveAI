# ResolveAI Production Readiness Report

**Assessment date:** 2026-12-26
**Status: BLOCKED for production deployment.** The frontend production build succeeds, and backend unit/application tests are being run with Java 17. Production should wait for the embedding migration plan, schema-management hardening, production secrets/origins, and live infrastructure validation below.

## Scope and safety

Reviewed the React/Vite frontend, Spring Boot backend, Dockerfiles, Compose configuration, database migrations and persistence, environment templates, JWT/security configuration, tenant-scoped services, Gemini/RAG wiring, upload handling, logging, health checks, and deployment/backup documentation. No database, Docker container, or volume was modified. No public deployment was attempted, and no secret values were printed. The PostgreSQL Testcontainers integration test was excluded because it may create and remove a Docker container.

## Ready items

- **Architecture and toolchain:** existing React, Vite, TypeScript and Tailwind frontend; Spring Boot 3.5 Maven backend; Java 17 release target; PostgreSQL 16 with pgvector; Docker Compose deployment path.
- **Frontend build:** `npm run build` passed (TypeScript project build and Vite production bundle).
- **Production frontend networking:** API client uses the relative `/api/v1` path and Nginx proxies `/api/` to the backend. The built production assets were checked for `http://localhost:8081`; it was absent. Localhost is used only by Vite's development proxy.
- **Container persistence and startup:** Compose uses a named PostgreSQL volume, PostgreSQL readiness health check, backend readiness health check, and service dependency ordering. Database host port and frontend host port bind to loopback by default. Backend is not directly host-published.
- **Container hardening:** backend runtime image runs as a non-root user; frontend uses the unprivileged Nginx image. Docker build contexts exclude `.env` files and generated/dependency directories.
- **Request and application health:** actuator exposes only health/info, health detail is hidden, and readiness includes database health. Nginx has an independent `/healthz` check.
- **Authentication and authorization:** stateless bearer-token Spring Security, BCrypt passwords, public endpoints are explicit, and method-level authorization is present. JWT signing secret is environment supplied and the provider validates a minimum 32-byte secret and constrains configured expiry to 1 minute–30 days. Default expiry is 24 hours.
- **CORS:** exact origins are parsed from configuration; credentials are enabled without wildcard origins. Compose requires `CORS_ALLOWED_ORIGINS` rather than silently supplying a permissive origin.
- **Tenant isolation:** reviewed ticket, organization, user, knowledge-document and RAG access paths scope queries or vector metadata to the authenticated organization. This is application-level isolation; PostgreSQL row-level security is not configured.
- **AI reply approval:** AI reply suggestions are returned/stored as drafts and the API indicates approval is required. Sending a customer message remains an explicit agent action. Recommendation application records the approving user/time. No automatic AI-to-customer send path was found in the reviewed flow.
- **Uploads:** multipart max is 10 MB per file / 11 MB per request, matched by Nginx. Knowledge documents permit PDF and TXT, clean filenames, validate PDF signature or UTF-8 text, reject empty/blank and oversized extracted content, and scope records by organization.
- **Logging:** production uses structured console logs. Request logs include method, path, status, duration and request ID, not bodies. General exception responses are generic; error logs record exception type and request metadata rather than exception message/stack or submitted content. AI error messages are mapped to safe user-facing text.
- **Database backup procedure:** `DEPLOYMENT.md` documents PostgreSQL custom-format dump and restore to a separate database. This is a procedure, not a scheduled/verified backup service.

## Blocked items

1. **Knowledge-base embedding provider is retired.** Configuration uses `text-embedding-004`, which Google lists as shut down on 2026-01-14. The database vector field and Spring AI store are dimensioned at 768. Changing the model alone would leave old vectors in a different embedding space and could make retrieval invalid. Plan and execute a controlled re-embedding/reindex of all knowledge documents, validate retrieval, and only then switch production. Google’s [model deprecation schedule](https://ai.google.dev/gemini-api/docs/deprecations) and [embedding model documentation](https://ai.google.dev/gemini-api/docs/embeddings) describe current availability and replacements.
2. **Production schema migrations require live validation.** `application-prod.yml` now uses `spring.jpa.hibernate.ddl-auto: validate`, while Flyway V1 is a baseline marker and V2 creates knowledge/vector tables. Existing core tables must still be inventoried and covered by reviewed, tested Flyway migrations before migrating to a strict migration-only policy.
3. **No live production dependency validation.** A real PostgreSQL 16/pgvector database, production Gemini key/model authorization, externally reachable TLS reverse proxy, and production CORS origin were not validated. The Gemini chat model configured by default (`gemini-3.5-flash-lite`) is listed by Google without an announced shutdown date, but a successful request still depends on the target Google project, API enablement, key restrictions, quota, and network access.
4. **Production configuration is not provisioned.** The repository has templates and Compose variable requirements, not production-specific credentials/origins or a secret-manager integration. The local `.env` is for development and must not be reused in production.
5. **Full database integration test was not run.** The Testcontainers test was skipped to honor the instruction not to create/remove Docker containers. This leaves actual PostgreSQL migration/vector behavior unverified in this run.

## Security risks and missing configuration

- **Production secrets:** provision a unique high-entropy JWT secret of at least 32 bytes, database credentials with least privilege, and a restricted Gemini key through a secret manager or protected deployment secret store. Do not copy the local `.env` or commit credentials. Define rotation and incident-response procedures.
- **CORS / public edge:** set `CORS_ALLOWED_ORIGINS` to exact HTTPS origins only if frontend and API are cross-origin. For the bundled same-origin Nginx deployment, keep the external edge on one origin. The repository does not provide TLS termination, firewall rules, DNS, or a managed ingress; configure these before internet exposure. Keep PostgreSQL private.
- **Database schema:** no production migration plan exists for existing Hibernate-managed core tables. Baseline history and real schema need explicit reconciliation before moving to migration-only schema control.
- **Embeddings:** set a supported embedding model only alongside a data-preserving full reindex plan. Keep old production data/backups until new vectors and retrieval have been validated. A model name change is not a migration.
- **Uploads:** extension, signature, and parsing checks are useful but do not provide malware scanning, tenant quotas, request rate limits, or PDF decompression/resource limits. Add operational limits/monitoring and consider isolated scanning/parsing before accepting untrusted files at scale.
- **Tenant boundaries:** isolation is enforced in application queries and vector metadata, not PostgreSQL RLS. Preserve organization-scoped access checks in new endpoints and retain cross-tenant negative tests.
- **Operational controls:** Compose has no explicit CPU/memory limits, log rotation, automated backup job, off-site retention, or alerting. Add deployment-environment controls before production traffic. Pin images by digest after selecting approved versions.
- **Tokens:** the default 24-hour bearer token has no refresh/revocation mechanism identified in this review. Set an expiry appropriate to operational risk and ensure HTTPS everywhere; assess revocation/rotation needs for the deployment model.
- **Gemini fallback:** real AI can be unavailable due to credentials, model access, quota, network or timeout. Keep the existing fallback label visible and monitor Gemini readiness separately from basic backend liveness. Do not infer provider availability solely from a configured key.

## Environment and model review

- `application.yml` supplies the common Gemini chat and embedding model/key placeholders, 25-second Gemini timeout, 10/11 MB multipart caps, 768-dimensional pgvector store and Flyway settings. Its default active profile is `dev`; non-Compose production launches must explicitly activate `prod`.
- `application-dev.yml` uses local PostgreSQL defaults, enables Hibernate `update` and SQL display, and allows local frontend origins. It is development-only.
- `application-prod.yml` uses environment-backed DB/JWT/CORS settings, disables SQL display and OpenAPI by default, enables structured logs and graceful shutdown, hides actuator details, and validates the Hibernate schema at startup. Its empty direct-launch CORS default requires the handling above.
- Root `.env.example` and Compose default chat model to `gemini-3.5-flash-lite`; `backend/.env.example` was stale. This audit aligned its chat model and added a warning in both environment templates that the embedding model must not be changed without reindexing. No key was added.
- Google’s listed chat model is not the current blocker; the retired embedding model is. Provider authentication/authorization and live API availability were not tested, to avoid exposing credentials or changing service state.
- Frontend production API configuration remains same-origin (`/api/v1`); development-only `localhost:8081` is in Vite proxy configuration.

## Docker and database recommendations

- Keep the named PostgreSQL volume and take a verified backup before any migration or image rollout. Never use `docker compose down -v`. Use `docker compose stop` / `docker compose up -d` or controlled service recreation only when an operator is ready; this audit did not run Compose lifecycle commands.
- Before deployment, inspect rendered Compose configuration without printing resolved secrets, validate the exact image versions, set loopback/public edge bindings intentionally, and configure TLS, host firewall, resource limits, log rotation, and restart/alert monitoring.
- Run the PostgreSQL service health check first, then backend readiness and frontend health checks. Do not treat a live HTTP process as proof Gemini or vector retrieval is healthy.
- Schedule encrypted PostgreSQL custom-format backups to off-host storage with least-privilege credentials, access control, retention, and monitoring. Treat the named volume as persistence, not backup. Include database/extension/version metadata and keep secrets in a separate secret store.
- Perform periodic restore drills into a separate empty PostgreSQL 16 + pgvector database. Validate schema, row counts, organization boundaries and representative knowledge retrieval. Do not restore over the live database or use destructive `pg_restore --clean` against production.
- Existing documented local backup pattern (replace the destination with a protected path and keep credentials out of command history):

  ```sh
  docker compose exec -T postgres pg_dump -U "$DB_USER" -d "$DB_NAME" -Fc > resolveai-backup.dump
  pg_restore --list resolveai-backup.dump
  ```

  Restore only into a separately created empty test database after starting a compatible PostgreSQL 16/pgvector service:

  ```sh
  createdb -h 127.0.0.1 -p 5434 -U "$DB_USER" resolveai_restore_check
  pg_restore -h 127.0.0.1 -p 5434 -U "$DB_USER" -d resolveai_restore_check --no-owner resolveai-backup.dump
  ```

  Secure the dump file and remove it only according to the organization’s approved retention process.

## Required code and operations changes before deployment

1. Design and rehearse a resumable, data-preserving knowledge-base reindex to a currently supported embedding model; verify vector dimensions and retrieval quality before cutover.
2. Inventory the deployed database schema and add reviewed Flyway migrations for all legacy application tables. Validate startup and schema parity against a representative production snapshot before considering a migration-only `none` policy.
3. Provision production-only database/JWT/Gemini secrets and exact external origin settings; validate key restrictions, Gemini API access/quota, and connection timeouts in a staging environment.
4. Add automated encrypted off-site backups, retention/monitoring, and restore drills.
5. Add PDF parsing resource controls, upload quotas/rate limits, and malware scanning appropriate to the threat model.
6. Add deployment observability for database readiness, Gemini availability/error rates, fallback rate, migration status, disk space and backup freshness; preserve privacy-safe logging.
7. Run the PostgreSQL Testcontainers migration/vector test in an explicitly approved disposable test environment, then perform staging smoke and responsive browser checks before any production rollout.

## Local build and test commands

Run from the repository root. These commands do not start Compose or alter database/container state.

```sh
cd ~/resolveai
npm ci --prefix frontend
npm --prefix frontend run build

cd backend
export JAVA_HOME="$(/usr/libexec/java_home -v 17)"
export PATH="$JAVA_HOME/bin:$PATH"
mvn -B clean -Dtest='!PostgresPgVectorMigrationIntegrationTest,!ResolveAiApplicationTests' test
```

The backend command compiles production and test code with Java 17. It excludes the Docker-backed PostgreSQL integration test (container lifecycle is prohibited here) and the random-port application startup test (this workspace denied its embedded server socket bind). Run both in a disposable test environment with Docker lifecycle permission and local server binding allowed.

## Verification results

- Frontend TypeScript + Vite production build: **passed**.
- Backend Java 17 non-Docker unit/integration tests: **38 passed, 0 failed, 0 errors** with `ResolveAiApplicationTests` and `PostgresPgVectorMigrationIntegrationTest` excluded. Production and test sources compiled at Java release 17.
- Backend broader attempt: 39 tests, 38 passed and 1 errored because the workspace denied `ResolveAiApplicationTests`' embedded server socket bind (`Operation not permitted`).
- PostgreSQL/pgvector Testcontainers integration test: **not run** (container lifecycle prohibited by the requested safety rules).
- Docker image builds, Compose startup, live Gemini request, and browser workflow testing: **not run**; these were outside safe verification scope and no live deployment was attempted.

**Deployment readiness: BLOCKED.** Resolve the retired embedding model with a verified reindex and establish safe schema migrations before production. Then supply production secrets/origins, backup/restore operations, and validate real PostgreSQL/Gemini connectivity in staging.
