# Release Readiness

## Scope

This checklist is for the current MVP:

- upload documents
- build the knowledge base
- retrieve evidence
- generate outline and sections
- edit locally
- export the draft

## Engineering Checks

- [ ] `npm run lint`
- [ ] `npm run typecheck`
- [ ] `npm run build`
- [ ] `npm run db:check` with `DATABASE_URL` configured
- [ ] `GET /api/system/health` returns `ready` or expected `degraded`
- [ ] parser runtime is available on the target machine

## Product Checks

- [ ] upload page clearly explains supported file types and limits
- [ ] processing states are visible as `queued / processing / ready / failed`
- [ ] library search returns document title, section title, page number, and excerpt
- [ ] workspace blocks generation when evidence is absent
- [ ] every generated section exposes traceable evidence
- [ ] editor actions keep the citation-first constraint
- [ ] export works for Markdown, DOCX, and PDF

## UX Acceptance

- [ ] the first action on each page is obvious within 3 seconds
- [ ] empty states explain what to do next
- [ ] loading states and success/error feedback are visible
- [ ] Chinese terminology is consistent across upload, library, workspace, and settings
- [ ] the interface feels content-first rather than like an admin dashboard

## Runtime Checks

- [ ] `docker compose up -d postgres` succeeds locally
- [ ] `docker compose up -d --build app` succeeds locally
- [ ] `npm run db:init` succeeds against the configured database
- [ ] embeddings are written when document processing finishes and PostgreSQL is enabled
- [ ] library retrieval falls back safely if pgvector is unavailable
- [ ] health endpoint clearly distinguishes database, parser, provider, and storage status
- [ ] large PDFs degrade gracefully through segmented parsing instead of failing the whole document immediately
- [ ] document processing is serialized so multiple large uploads do not run Docling concurrently

## Known Remaining Risks

- end-to-end automated tests are still limited
- parser runtime is not bundled into the application container image
- production deployment, monitoring, and backup strategy still need a dedicated launch pass
