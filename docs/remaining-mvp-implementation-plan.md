# Implementation Plan: Remaining MVP

## Overview

The MVP has been delivered in thin vertical slices, each leaving the product in a working state. The implementation now covers the full core path: upload, processing, retrieval, outline generation, section drafting, editing, citation inspection, and export.

## Architecture Decisions

- Keep local storage as the development persistence layer until PostgreSQL wiring is ready.
- Model the ingestion pipeline explicitly with status transitions and chunk artifacts.
- Treat Docling as an adapter behind a parser interface, not as a direct dependency of route handlers.
- Keep generation blocked until evidence records exist in a usable format.

## Task List

### Phase 1: Knowledge Asset Foundation

- [x] Task 1: Define ingestion artifact contracts
  - Acceptance: document chunks and processing responses have stable types
  - Verify: `npm run lint` and `npm run build`
  - Files: `src/types/domain.ts`, `src/services/*`

- [x] Task 2: Add document processing route and state transitions
  - Acceptance: a queued document can be moved to processing and then ready or failed
  - Verify: `npm run lint` and `npm run build`
  - Files: `src/app/api/**`, `src/services/**`

- [x] Task 3: Add upload page controls for knowledge-base processing
  - Acceptance: users can trigger processing and see status changes clearly
  - Verify: `npm run lint`, `npm run build`, manual UI pass
  - Files: `src/features/upload/**`, `src/services/documents-client.ts`

### Checkpoint: Knowledge Asset Foundation

- [x] App builds cleanly
- [x] Upload flow and process trigger are visible
- [x] Failed parser runs produce explicit errors instead of silent failure

### Phase 2: Retrieval Foundation

- [x] Task 4: Persist chunk artifacts and expose retrieval-ready read APIs
- [x] Task 5: Build semantic retrieval contract and evidence selection data shape
- [x] Task 6: Surface real evidence cards in `/library`

### Checkpoint: Retrieval Foundation

- [x] Document chunks can be inspected
- [x] Retrieval result shape includes document name, page, section, chunk text

### Phase 3: Citation-First Writing

- [x] Task 7: Add outline generation contract
- [x] Task 8: Add section-by-section generation contract
- [x] Task 9: Add citation mapping record and evidence panel binding

### Checkpoint: Writing Foundation

- [x] Generated content is blocked when evidence is absent
- [x] Paragraphs can map to citations

### Phase 4: Editing And Export

- [x] Task 10: Integrate TipTap editor shell
- [x] Task 11: Add rewrite/continue/shorten/expand actions against provider layer
- [x] Task 12: Add DOCX/PDF export pipeline

### Phase 5: Provider And Workspace Control

- [x] Task 13: Connect remote OpenAI-compatible provider output with deterministic fallback behavior
- [x] Task 14: Surface provider runtime source inside the workspace
- [x] Task 15: Allow users to refine outline sections before section generation
- [x] Task 16: Replace placeholder settings content with a readable provider configuration page

## Risks and Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Local Python runtime is broken | High | Keep Docling behind an adapter and fail clearly while preserving route/API contracts |
| Local storage diverges from PostgreSQL schema | Medium | Mirror the SQL schema naming in local artifact shapes |
| Writing gets built before retrieval is trustworthy | High | Do not implement section generation until evidence record APIs exist |

## Next Slice

The next slice should focus on hardening and production-readiness rather than adding new MVP surface area:

1. improve parser resilience for low-quality PDFs and zero-chunk failures
2. replace remaining placeholder or corrupted copy in non-core screens
3. prepare the storage contract for PostgreSQL + pgvector migration without changing API boundaries

The core MVP value chain is now in place. The next work should reduce operational risk and improve polish.

## Update: Storage Migration Preparation

This slice has now been partially completed:

- `pg` client dependency is installed
- PostgreSQL schema initialization script is available through `npm run db:init`
- local `PostgreSQL + pgvector` docker runtime is available through `npm run db:up`
- documents and chunk artifacts can mirror into PostgreSQL when `DATABASE_URL` is configured
- local `storage/` remains the safe fallback path for current MVP development

What remains for the full PostgreSQL + pgvector milestone:

1. write embeddings into the `embeddings` table through the provider layer
2. switch retrieval from local chunk scoring to PostgreSQL-backed semantic search
3. add Docker and environment setup guidance for a full local database runtime
