# Spec: Remaining MVP Delivery

## Assumptions

1. Current phase is local single-user development, so `storage/` can remain the temporary persistence layer.
2. PostgreSQL + pgvector will replace local storage later without changing API contracts.
3. Docling is the only approved parser for PDF/DOCX ingestion.
4. The current machine has a Python runtime issue, so Docling integration must be designed defensively and fail clearly.

## Objective

Build the remaining MVP path for the Academic Writing Workspace:

- uploaded documents become searchable knowledge assets
- knowledge assets feed citation-grounded writing
- writing remains section-first and human-editable
- exports are available without introducing multi-agent complexity

Primary success path:

1. User uploads papers.
2. System parses documents and builds chunks.
3. User generates an outline.
4. User generates one section at a time with evidence.
5. Every generated paragraph maps to traceable citations.
6. User edits and exports the result.

Current implementation status:

- Upload, processing, and local artifact persistence are working.
- Retrieval-backed outline and section generation are working.
- TipTap editing, rewrite actions, and evidence inspection are working.
- Markdown, DOCX, and PDF export are working.
- The provider layer now supports remote OpenAI-compatible generation with deterministic fallback behavior.
- Users can refine outline sections before generating draft prose.

## Tech Stack

- Next.js 15
- TypeScript
- TailwindCSS
- Ant Design Icons
- Local storage contract now, PostgreSQL + pgvector next
- Docling for parsing
- TipTap for editor in a later slice

## Commands

- Dev: `npm run dev`
- Lint: `npm run lint`
- Build: `npm run build`
- Python check: `python --version`

## Project Structure

- `src/app/`
  - App Router pages and API routes
- `src/features/`
  - Page-level product modules
- `src/services/`
  - Storage, ingestion, parser, and client contracts
- `src/providers/`
  - Model provider abstraction
- `src/database/`
  - SQL schema and storage contracts
- `docs/`
  - Product, spec, and plan documents
- `storage/`
  - Local uploaded files and generated artifacts during development

## Code Style

- Keep vertical slices small and verifiable.
- Prefer stable contracts before implementation detail.
- Use explicit types for records crossing API boundaries.
- Business code must not know a concrete model vendor.

Example:

```ts
export interface ModelProvider {
  generate(input: GenerateInput): Promise<unknown>;
  rewrite(input: RewriteInput): Promise<unknown>;
  embedding(input: EmbeddingInput): Promise<unknown>;
}
```

## Testing Strategy

- Every slice must pass:
  - `npm run lint`
  - `npm run build`
- Manual verification is acceptable for UI flow until dedicated test coverage is introduced.
- High-risk runtime integrations must fail with explicit user-facing error messages.

## Boundaries

- Always:
  - preserve Citation First
  - keep uploads, parsing, retrieval, and generation as separate contracts
  - expose actionable empty, loading, success, and error states
- Ask first:
  - adding a database dependency
  - changing the parser away from Docling
  - introducing background workers or queues
- Never:
  - generate claims first and search citations later
  - hardcode provider SDKs in feature modules
  - introduce multi-agent orchestration for MVP

## Success Criteria

- Documents can move through explicit states: `queued -> processing -> ready | failed`
- Parsed chunk artifacts have a stable local storage contract
- Retrieval can rely on chunk records containing page and section metadata
- Writing APIs can consume evidence-shaped records instead of raw files
- Export stays downstream of citation mapping rather than bypassing it
- Provider switching remains environment-driven and business-code agnostic
- Workspace generation continues to block unsupported claims when evidence is absent

## Open Questions

- Whether the local machine Python environment should be repaired or isolated through a dedicated parser runtime
- Whether embeddings will be generated through the same provider abstraction or a separate embedding provider contract
- When to replace local storage with PostgreSQL + pgvector without breaking the current API contract
