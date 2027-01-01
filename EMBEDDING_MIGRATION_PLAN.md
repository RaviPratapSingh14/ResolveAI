# ResolveAI Embedding Migration Plan

**Purpose:** safely move ResolveAI knowledge search from Google’s retired `text-embedding-004` model to a supported model.
**Status:** plan only. No application settings, code, running services, database data, tables, or Docker containers were changed by this inspection.

## 1. What is configured today

The embedding model appears in several places. They must agree when a migration is eventually performed:

| Location | Current setting | Why it matters |
| --- | --- | --- |
| `backend/src/main/resources/application.yml` | `spring.ai.google.genai.embedding.text.options.model` defaults to `text-embedding-004` | Main Spring AI embedding model setting. It also sets embedding `dimensions: 768`. |
| `backend/src/main/resources/application.yml` | `spring.ai.vectorstore.pgvector.dimensions: 768` and table `resolveai_kb_vectors` | Spring AI’s expected vector size and active vector table. |
| `backend/src/main/resources/db/migration/V2__knowledge_and_pgvector.sql` | `embedding VECTOR(768)` on `resolveai_kb_vectors` | PostgreSQL rejects vectors of a different size in this column. |
| `docker-compose.yml` | `GEMINI_EMBEDDING_MODEL` defaults to `text-embedding-004` | This Compose default overrides the application default when running in Compose. |
| `.env.example` and `backend/.env.example` | `GEMINI_EMBEDDING_MODEL=text-embedding-004` | Example environment settings can be copied by a developer. |

There may also be a value in a local `.env` or the environment of a running service. Do not print it or change it as part of this plan. When implementation is authorized, check its **model name only** without displaying other environment values.

## 2. Supported replacement and vector size

Google’s current recommended replacement for `text-embedding-004` is **`gemini-embedding-2`**. Google lists `text-embedding-004` with a shutdown date of **January 14, 2026**, and lists `gemini-embedding-2` as supported with no shutdown date announced. See Google’s [Gemini model deprecation schedule](https://ai.google.dev/gemini-api/docs/deprecations).

`gemini-embedding-2` returns 3,072 values by default. Google supports selecting an output size and recommends **768**, **1,536**, or **3,072**. The official docs show requesting `output_dimensionality: 768` and getting a 768-element vector. Therefore, the least disruptive target for ResolveAI is:

```text
Model: gemini-embedding-2
Output dimensions: 768
Destination column: VECTOR(768)
```

This keeps the PostgreSQL column size the same. It **does not** make old and new vectors interchangeable: embeddings from different models have different meanings, even if they both have 768 numbers. Every searchable stored chunk needs a new embedding, and every search question must be embedded with the same new model. See Google’s [Embedding documentation](https://ai.google.dev/gemini-api/docs/embeddings), including [output dimension guidance](https://ai.google.dev/gemini-api/docs/embeddings#control-embedding-size).

### Gemini Embedding 2 formatting detail

Google’s documentation recommends task-specific text prefixes for text retrieval with Gemini Embedding 2. For example, format a question as `task: search result | query: ...` and a document chunk as `title: ... | text: ...`. ResolveAI currently configures Spring AI with `task-type: RETRIEVAL_DOCUMENT`, and sends ordinary questions to vector search. During implementation, verify that the pinned Spring AI Google GenAI integration supports the new model and 768 output size, and update the embedding path so **both stored document chunks and search questions use Google’s recommended compatible formatting**. Keep the original unprefixed chunk text in vector-store content so answers and citations show clean text. This is a code compatibility item to test; changing only the model-name environment variable is not a complete migration.

## 3. What ResolveAI currently saves

- The `knowledge_documents` table stores document ID, organization ID, filename, file size, processing status, and chunk count. It does **not** store the uploaded PDF/TXT file or its full extracted text.
- `resolveai_kb_vectors` stores each chunk’s text in `content`, the embedding in `embedding`, and JSON metadata including `organizationId`, `documentId`, `fileName`, and `chunkIndex`.
- The current chunker makes chunks around 1,400 characters with overlap. Existing chunk text in the vector table is the source to re-embed for documents that were successfully indexed.
- A document marked `FAILED`, or a `READY` document with missing chunks, may not have enough vector text to rebuild. The original uploaded file would need to be found and uploaded again if it is still needed. Do not silently mark such a document complete.
- The current vector records do not include an embedding-model version field. Inventory/count checks and a separate destination table are important to avoid mixing old and new vectors.

## 4. Safe migration design

Use a **shadow-table migration**: build the new vectors in a separate 768-dimension table and leave `resolveai_kb_vectors` untouched until validation is complete. Do not update old embeddings in place during the first migration.

The reindex job should:

1. Read chunk content and metadata from the old table in small, bounded batches.
2. Ask `gemini-embedding-2` for each chunk embedding with output size 768.
3. Write the original chunk text and metadata plus the new vector to the shadow table. Preserve stable source IDs where practical, or keep a durable old-to-new ID mapping.
4. Record a checkpoint (last completed row/batch) and per-record failures in a migration job record or an equally durable manifest. Only advance the checkpoint after the batch has been written successfully.
5. Make retries idempotent: rerunning a completed batch must update/recognize the same destination rows rather than create duplicate chunks. Keep organization/document metadata unchanged.
6. Track expected vs processed counts per organization and document, including `documentId`, `chunkIndex`, and filename. Do not log document text or the API key.

The app’s upload/deletion behavior must be considered during the migration. For the beginner-safe first rollout, schedule a maintenance window and pause knowledge-document upload/delete operations while taking the source inventory and building the shadow table. Keep the existing table available for rollback. If the service must remain writable, implementation needs a tested dual-write/catch-up design before the migration starts; do not improvise that during cutover.

## 5. Step-by-step plan for the later implementation

### Phase A — Prepare and protect

1. Confirm that the running backend’s configured model and database target are the intended ResolveAI instance without displaying any secrets. Do not rely on a Compose default if a local environment variable can override it.
2. Confirm the project’s demo/test-data assumption and identify whether any knowledge documents need to be retained. ResolveAI does not save the original uploads, so locate the original files for any failed/incomplete documents before relying on a rebuild.
3. Create a PostgreSQL custom-format backup using the project’s approved backup procedure and verify that the archive can be listed. Store it outside the database volume in protected storage. Do not use a backup file in place of a restore test.
4. Record read-only baseline counts: `knowledge_documents` by status and `resolveai_kb_vectors` by organization and document ID. Compare each READY document’s `chunk_count` with its vector rows; list orphan vector rows separately. Do not delete or repair discrepancies yet.
5. Confirm the Google API project has access/quota for `gemini-embedding-2` and run a small test from a safe staging/dev environment. Check that the response has exactly 768 values. Never put an API key in source, terminal command text, or report output.
6. Verify the Spring AI version can send Gemini Embedding 2 requests with 768 output values and correct retrieval formatting. If not, first implement/test a compatible adapter. Do not start bulk reindexing until this one-item check passes.

### Phase B — Build new vectors without replacing old ones

7. Enter the planned maintenance window or enable the already-tested dual-write/catch-up method. Make a new shadow table using the same metadata/content shape and `VECTOR(768)`. Do not rename, truncate, drop, or alter the old table.
8. Start the reindex in small batches from the old vector table’s `content` and metadata. Use the same stable chunk text for input, with Gemini Embedding 2’s recommended document formatting for the embedding request.
9. After each successful API response, verify the returned dimension is 768, then write the row and checkpoint in a way that can be retried safely. Apply bounded retries and backoff for temporary rate limits/timeouts. Put permanent failures in a report for manual review and continue only if the job can safely resume.
10. If the process stops, leave both tables intact. Restart from the last committed checkpoint; safely retry the incomplete batch. Before resuming, compare destination row counts and IDs to the checkpoint so no batch is skipped or duplicated.
11. Reconcile the final destination: total rows, per-document counts, metadata presence, no unexpected duplicate IDs, no wrong dimensions, and no missing READY-document chunks. Resolve all failures from the original files if needed; do not delete the document records to make counts look consistent.

### Phase C — Test, cut over, and keep rollback available

12. In a staging copy, point both document ingestion and query embedding to Gemini Embedding 2 with 768 dimensions, and point the vector store at the shadow table. Ingestion and search must use the same model and the agreed Google task formatting.
13. Run the search checks in Section 6. Also check that results stay within the requesting organization and still return the correct filename/source excerpt.
14. Cut over only after counts and search checks pass. Change the active table/model settings together; do not switch the query model while still querying old-model vectors.
15. Verify the production-like application health, test a newly uploaded small document, ask a knowledge question, and inspect logs for safe, useful status/error reporting without secrets or document content.
16. Keep the old `resolveai_kb_vectors` table unchanged and available for the agreed rollback period. If validation fails, point the app back to the old table only if old-model query calls remain available; because `text-embedding-004` is shut down, the practical rollback may require restoring a tested backup or rolling back to a known working re-embedding release. Do not assume the old model can still generate query vectors.
17. After a stable observation period and a verified backup, decide separately what to do with the old table. Any later removal is a distinct, explicitly reviewed cleanup task; it is not part of this migration plan.

## 6. How to check knowledge search after migration

Use a safe staging/demo organization with known documents. Do not run these checks against a user’s production data without authorization.

1. **Indexing:** upload one small TXT document containing a distinctive fact, such as `The demo return window is 37 days.` Wait until the document status is `READY`. Verify its chunk count is non-zero and the matching destination vector row has 768 dimensions.
2. **Relevant search:** in the Knowledge Base screen, ask `What is the demo return window?` (or call the existing authenticated `POST /api/v1/knowledge/ask` endpoint). The answer should state 37 days and cite the uploaded filename. This exercises query embedding, pgvector similarity search, retrieved context, and answer generation.
3. **Unrelated search:** ask a question not covered by the test document. The app should say it lacks enough supporting knowledge instead of inventing a fact.
4. **Organization isolation:** if two demo organizations exist, put a different fact in each. Log in as each organization and confirm it only sees/cites its own document. Do not use another organization’s token for a migration operation.
5. **Regression and consistency:** repeat the same known questions several times, check the expected source is consistently among retrieved sources, and test Unicode/longer content if representative. Compare a small fixed set of baseline questions before/after; semantic answers need not have identical wording, but the right facts and citations should remain.
6. **Failure handling:** in staging only, test a controlled temporary embedding-provider failure and confirm the batch is recorded as failed/retryable, the old table remains untouched, and resuming does not duplicate rows or mark incomplete documents READY.

## 7. Beginner summary

Think of an embedding as a numeric fingerprint of a piece of text. A vector database compares fingerprints to find related text. Google retired the fingerprint maker ResolveAI currently uses. The replacement can still make 768-number fingerprints, so the database column can stay the same size, but the new fingerprints are made differently. Every saved chunk must be fingerprinted again, and questions must use the same new maker.

The safe approach is: **back up → build new vectors in a separate table → check counts and search results → switch the app → keep the old table for rollback**. Never change only the model name and assume old vectors will work. Never clear the old table to make room while the new one is still being built.

## Official Google references

- [Gemini model deprecation schedule](https://ai.google.dev/gemini-api/docs/deprecations) — `text-embedding-004` shutdown and recommended replacement.
- [Gemini embeddings guide](https://ai.google.dev/gemini-api/docs/embeddings) — `gemini-embedding-2`, retrieval formatting, and model request examples.
- [Embedding output dimensions](https://ai.google.dev/gemini-api/docs/embeddings#control-embedding-size) — output sizes and Google’s 768-dimension example.

**Next step:** review this plan and confirm which demo documents, if any, should be preserved. Then authorize a separate implementation task for the migration code and tests. Until then, keep the application configuration and running services unchanged.
