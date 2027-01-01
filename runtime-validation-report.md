# ResolveAI Production Readiness Report

## Java 17 Downgrade Verification

**Verified:** 2026-12-19
**Status:** Java 17 compilation and packaging PASS; Docker image build BLOCKED because the Docker daemon is unavailable.

This update supersedes the Java 25 target and toolchain statements in the historical audit below. The backend now declares Java 17, uses Java 17 Docker images, and has macOS `JAVA_HOME`/`PATH` setup instructions in [DEPLOYMENT.md](./DEPLOYMENT.md).

| Check | Result |
|---|---|
| Java / javac | `17.0.17` / `17.0.17` |
| Maven | `3.9.11`, running on Java `17.0.17` when `JAVA_HOME` is set to the installed JDK 17 |
| `mvn -B -f backend/pom.xml clean test` | PASS; 36 tests, 35 passed, 0 failed, 1 Docker-dependent PostgreSQL test skipped |
| `mvn -B -f backend/pom.xml package` | PASS; same test counts |
| Compiled/package bytecode | PASS; all checked class files use major version 61 (Java 17) |
| Runtime dependency bytecode | PASS; 163 packaged dependency JARs and 50,953 Java 17-loadable classes checked; none require a newer class-file version |
| Docker build | BLOCKED; daemon unavailable; Java 17 builder/runtime tags verified to exist |
| CI configuration | No GitHub Actions or other CI configuration found to update |

Java 17 compilation exposed `Executors.newVirtualThreadPerTaskExecutor()` and `List.getFirst()` usage. The SSE executor now uses a Java 17-compatible cached thread pool with shutdown on bean destruction; test assertions use `List.get(0)`. Spring Boot 3.5.16, Spring Security 6.5.11, Spring Data JPA 3.5.13, Hibernate 6.6.53.Final, PostgreSQL JDBC 42.7.12, and Spring AI 1.1.0 compiled and passed the available tests on JDK 17 without dependency downgrades.

On this macOS host, invoking Homebrew Maven without setting `JAVA_HOME` still selects Java 25 even though `java` on `PATH` is Java 17. The documented exports were used for all Java 17 build commands; add them to `~/.zshrc` to make that selection persistent. The Java 17 SSE executor uses platform threads, which consume more resources than virtual threads at high concurrency; capacity should be monitored under production streaming load.

The remainder of this file records the earlier Java 25 production-readiness audit. Its Java 25 target/toolchain findings are historical; PostgreSQL/Gemini/Docker and other production-readiness limitations remain applicable unless stated otherwise.

**Generated:** 2026-12-19T10:30:15+05:30
**Target:** `/Users/ravipratapsingh/resolveai`

## Executive Summary

| Area | Status | Evidence and limitations |
|---|---|---|
| Environment and Java 25 consistency | FAIL | Maven and Docker configuration use Java 25, but shell `java` and `javac` resolve to Java 17; no CI workflow was found. |
| Java 25 and framework compatibility | PASS | Backend Maven build/tests use Java 25.0.1; resolved Spring Boot 3.5.16 and Spring AI 1.1.0 are compatible with the Java 25/Spring Boot 3.5 line. |
| Backend automated tests | PASS | `mvn -B -f backend/pom.xml test` exited 0: 36 tests, 35 passed, 0 failed, 1 skipped (Docker-dependent PostgreSQL test). |
| API workflow checks | PASS | H2-backed end-to-end workflow and auth/ownership tests passed; role-specific and API coverage gaps are listed below. |
| PostgreSQL and pgvector | BLOCKED | Docker daemon and configured PostgreSQL endpoint unavailable; the PostgreSQL/pgvector Testcontainers test was skipped. No existing data or volume was touched. |
| Gemini and live RAG | BLOCKED | No live Gemini request was made. Configured `text-embedding-004` is shut down; migration/re-index is required before production retrieval can be verified. |
| Security source review | PASS | No confirmed exploitable findings in the reviewed areas. This is a source-review conclusion, not proof from live infrastructure testing. |
| Frontend build and basic rendering | PASS | Production build and npm audit passed; installed Chrome rendered the login and registration pages. Other screen flows and live API behavior were not browser-tested. |
| Docker production image | BLOCKED | Docker daemon unavailable; image build, container startup, injected environment, and container health checks were not run. |
| Production readiness overall | BLOCKED | Resolve the Java 17 host-toolchain mismatch, retired embedding model/re-index, and unavailable infrastructure validations before production sign-off. |

## 1. Environment Verification

| Check | Result | Evidence |
|---|---|---|
| `java` | FAIL | `openjdk 17.0.17`; does not match the project target. |
| `javac` | FAIL | `javac 17.0.17`. |
| Maven | PASS | Apache Maven 3.9.11 runs on Java 25.0.1. |
| Node.js / npm | PASS | Node.js v26.7.0 / npm 11.19.0. |
| Docker daemon | BLOCKED | `docker info` reports unavailable. |
| PostgreSQL endpoint | BLOCKED | `localhost:5434` did not accept a TCP connection; `psql` is not installed. |
| Required environment settings | PASS | Required database, JWT, Gemini, and CORS variable presence was checked without printing values. |
| CI Java version | NOT TESTED | No `.github/workflows` directory/workflow was found. |

The Maven compiler target and backend Docker builder/runtime images are configured for Java 25. The current shell Java/Javac are Java 17, so local runtime commands outside Maven are not consistently using Java 25. Configure the developer/host runtime to JDK 25. No database credentials were changed.

## 2. Java and Dependency Compatibility

**Java 25 compatibility: PASS.** Maven reports Java 25.0.1, and compiled class files use major version 69. Spring Boot 3.5.16 is compatible with Java 25; Spring AI 1.1.0 supports the Spring Boot 3.5 line.

Resolved backend versions reviewed:

| Component | Version | Result |
|---|---:|---|
| Spring Boot | 3.5.16 | Compatible with Java 25 |
| Spring Security | 6.5.11 | Targeted advisory check found no matching advisory |
| Spring Data JPA | 3.5.13 | Boot-managed compatibility |
| Hibernate ORM | 6.6.53.Final | Boot-managed compatibility |
| PostgreSQL JDBC | 42.7.12 | Targeted advisory check found no matching advisory |
| Spring AI | 1.1.0 | Compatible with Spring Boot 3.5.x |

Targeted GitHub Advisory checks for the listed Spring, Hibernate, PostgreSQL JDBC, and Spring AI coordinates returned no matches. This was **not** an exhaustive Maven transitive-dependency/SBOM scan. Frontend `npm audit` reported zero vulnerabilities after the React Router update.

## 3. Backend Tests and API Behavior

**Command:** `mvn -B -f backend/pom.xml test`
**Exit code:** 0
**Result:** 36 tests; 35 passed; 0 failed; 0 errors; 1 skipped.

The suite includes unit tests and the H2-backed `EndToEndApiIntegrationTest`. Registration/login, administrator workflows, customer denials, ticket ownership, and knowledge access checks exercised by the existing tests passed. `ResolveAiApplicationTests.applicationStartsServesRequestsAndShutsDownWithTheTestContext` passed and verifies random-port startup, `/api/v1/ping`, `/v3/api-docs`, and the effective pgvector table/dimension/schema-init properties.

### Requested backend flows

| Flow | Status | Test evidence and limits |
|---|---|---|
| Registration and login | PASS | End-to-end registration/login; auth service tests cover valid login, invalid password, and duplicate email. |
| User roles | PASS | Registration forces ADMIN; E2E creates an AGENT and checks CUSTOMER denials. Explicit AGENT endpoint permission behavior remains NOT TESTED. |
| Organization management | PASS | Registration creates an organization; `OrganizationServiceTest.updateOrganizationShouldUpdateNameAndTier` passes. |
| Ticket CRUD | NOT TESTED | E2E covers ticket create, read, assignment, messages, and status update; no ticket-delete test was found, so full CRUD is unverified. |
| Conversation management | PASS | E2E creates public/internal messages and checks customer filtering; conversation service tests cover internal-note access and agent replies. |
| Team management | NOT TESTED | Agent creation/listing and ticket agent/team assignment are covered, but no end-to-end team-management flow was found. |
| Analytics | PASS | E2E checks dashboard, volume, and category responses; analytics service test passes. |
| Error handling | NOT TESTED | Specific invalid-password, forbidden, and unauthorized paths are covered; no dedicated global error-response contract test was found. |
| API documentation | PASS | Random-port startup test receives HTTP 200 from `/v3/api-docs` and checks the OpenAPI payload. |

Security-relevant automated coverage present in the passing suite:

| Area | Test evidence |
|---|---|
| JWT expiry/signature | `JwtTokenProviderTest.rejectsExpiredTokens` and `signsAndValidatesTokenWithOrganizationClaims` check expiry, valid claims, and tampering. |
| Registration role | `AuthServiceTest.registerAlwaysCreatesAnAdminEvenIfCallerSuppliesAnotherRole`. |
| Current role/organization in authentication | `JwtAuthenticationFilterTest.authenticatesUsingCurrentAccountRoleAndOrganization`. |
| Unauthorized/role boundaries | `EndToEndApiIntegrationTest.fullWorkflowAndCustomerRbacIsolation` checks unauthenticated access and customer denials alongside administrator workflow. |
| Ticket ownership | `TicketServiceTest.customerCannotViewOtherCustomerTicket`; end-to-end customer isolation is also exercised. |
| Conversation confidentiality | `ConversationServiceTest.customerOnlyReceivesNonInternalMessages`. |
| Knowledge tenant filtering | `KnowledgeVectorServiceTest.similaritySearchAlwaysFiltersByOrganizationAndReturnsSourceMetadata`; end-to-end checks organization-scoped knowledge access. |
| PostgreSQL tenant/vector behavior | `PostgresPgVectorMigrationIntegrationTest.flywayCreatesKnowledgeSchemaAndPgvectorWorksOnPostgres` is present but was skipped because Docker was unavailable. |
| Agent endpoint permissions | No explicit test found for an agent being allowed/denied particular endpoints, including admin-only endpoints. |
| Citation validation | No test verifies that model citations correspond to retrieved sources. `KnowledgeRagServiceTest.answersFromRetrievedChunksAndReturnsSourceReferences` checks a mocked answer/source response only. |
| Human approval before sending AI replies | No explicit approval-workflow test found. The staff-reply test does not verify an AI draft approval gate. |

## 4. PostgreSQL and pgvector

**Status: BLOCKED.** The Docker daemon was unavailable and the configured PostgreSQL endpoint refused a connection. `PostgresPgVectorMigrationIntegrationTest` was skipped by Testcontainers. Consequently, Flyway against PostgreSQL, existing schema compatibility, pgvector extension availability, actual vector insertion, embedding dimensions in PostgreSQL, similarity search, and tenant filtering on PostgreSQL were not executed.

A confirmed configuration defect was fixed: the pgvector properties were incorrectly placed at `spring.vectorstore.pgvector`, outside Spring AI's supported `spring.ai.vectorstore.pgvector` prefix. The default table could therefore be selected instead of the Flyway-managed table. The configuration is now under the correct prefix in common and production settings. The passing startup test asserts `resolveai_kb_vectors`, dimension `768`, and `initialize-schema=false`; Spring startup logs also show the custom table name. The Flyway migration defines `resolveai_kb_vectors` with `VECTOR(768)`. Live database behavior remains unverified.

No database volume was deleted/recreated, no destructive database command was run, and no existing database data was modified.

## 5. Gemini and RAG

**Status: BLOCKED for live integration.** No Gemini API request was made. Chat/embedding generation, ingestion, chunking, vector writes, semantic retrieval, citations, insufficient-context behavior, and timeout/error behavior were not verified against Gemini and PostgreSQL.

The chat model default was updated to `gemini-3.5-flash-lite`, but availability and response behavior were not verified live. The configured embedding default remains `text-embedding-004`, which Google lists as shut down on 2026-01-14. `gemini-embedding-2` is the replacement, but existing 768-dimensional vectors cannot safely be reused across embedding models. Switching requires a controlled, non-destructive re-index; it was deferred rather than silently invalidating existing knowledge data. This is a production blocker.

No test was found that validates citations against retrieved source documents or proves an explicit human approval gate before customer replies. Treat retrieved content as untrusted; source review is not a substitute for an enforced approval control or its tests.

## 6. Security Review

**Source review status: PASS — no confirmed exploitable findings.** The review examined JWT validation, authorization/tenant boundaries, ticket ownership, knowledge access, CORS/configuration exposure, AI prompt boundaries, and human approval. This conclusion is distinct from the test evidence above; PostgreSQL-backed checks were skipped and citation/approval behavior lacks explicit test coverage.

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| — | — | — | — | No confirmed exploitable findings in reviewed security areas. | — |

The review noted that model citations are not programmatically verified and prompts are not a hard security boundary; no specific exploitable vulnerability was confirmed. Ensure production launches outside Compose explicitly activate the `prod` profile; the base configuration defaults to `dev`.

## 7. Frontend and API Compatibility

| Check | Status | Evidence |
|---|---|---|
| Production build | PASS | `npm --prefix frontend run build` completed successfully. |
| Dependency audit | PASS | `npm --prefix frontend audit` reported zero vulnerabilities. |
| API route alignment | PASS | Static frontend service/controller route-prefix inspection aligned; backend API workflow tests passed. |
| Login rendering | PASS | Installed Chrome headless rendered `/login`; expected heading, email field, sign-in action, and registration link were present. |
| Registration rendering | PASS | Installed Chrome headless rendered `/register`; organization, name, email, password, and submit controls were present. |
| Dashboard, inbox/details, AI Assistant, Knowledge Base, Analytics, Team, Settings | NOT TESTED | Authenticated browser flows were not exercised; live API/database services were unavailable. |
| Loading/empty/error/success states | NOT TESTED | No browser E2E suite exists in the frontend project. |

The browser automation helper could not launch because its isolated Playwright Chromium binary is absent. System Chrome was used for the login/registration rendering smoke checks; this does not count as full browser E2E/API verification.

## 8. Docker Production Build and Runtime

**Status: BLOCKED.** `docker info` failed because the daemon is unavailable. The Docker image was not built; container startup, injected environment, PostgreSQL connectivity, health checks, graceful shutdown, and secret scanning of the built image were not performed. Java 25 image tags were previously confirmed to exist, but that is not a substitute for building the project image.

No container was stopped or replaced. No Docker volume command was run.

## 9. Remaining Blockers and Risks

1. **BLOCKED — Embedding model:** replace retired `text-embedding-004` through a controlled re-index strategy and verify retrieval without discarding existing data.
2. **FAIL — Host toolchain mismatch:** configure `java` and `javac` to use JDK 25, consistent with Maven and container images.
3. **BLOCKED — PostgreSQL/pgvector:** rerun the skipped Testcontainers migration/vector test with a working Docker daemon or the existing PostgreSQL service; verify live writes/search without recreating volumes.
4. **BLOCKED — Docker image:** build and run the production image in an environment with Docker, then verify health and environment injection.
5. **NOT TESTED — Live Gemini:** verify chat, embedding, timeout/error behavior, and RAG with valid configuration without exposing credentials.
6. **NOT TESTED — Approval/citations:** add explicit verification that AI responses cannot be sent without human approval and citations are limited to retrieved sources.
7. **NOT TESTED — Browser workflows:** run authenticated browser checks for the remaining screens and their loading/empty/error/success states.
8. **NOT TESTED — CI:** add or inspect CI runtime configuration to confirm Java 25 selection.
9. **NOT TESTED — Exhaustive dependency scan:** run a complete transitive Maven advisory/SBOM scan.
10. **REVIEW — Production schema management:** production uses `ddl-auto: validate`; live database schema coverage still requires reviewed Flyway migrations for legacy modules.

## Changes and Safety

- Corrected the Spring AI pgvector property prefix in common and production configuration.
- Added startup assertions for the pgvector table, dimensions, and schema-initialization setting.
- Existing audit changes include Spring Boot 3.5.16, PostgreSQL JDBC 42.7.12, removal of redundant Hibernate dialect settings, Gemini chat-model default update, and React Router 7.18.8.
- No credentials were changed or exposed. No database volume/data was deleted or recreated. No Git commit was made.

## Overall Verdict

**BLOCKED — not ready for production sign-off.** Java 25 compatibility, the backend suite, frontend production build, dependency audit, API route alignment, basic login/registration rendering, and the pgvector configuration correction are supported by evidence. Production database/vector behavior, live Gemini/RAG, full browser flows, Docker build/runtime behavior, and CI Java selection remain unverified; the retired embedding model and host Java 17 mismatch require resolution.
