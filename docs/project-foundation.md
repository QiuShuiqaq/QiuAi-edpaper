# Academic Writing Workspace Foundation

## 1. Requirements Analysis

- Primary user: Chinese researchers who need to draft literature reviews and academic articles from real source documents.
- MVP scope:
  - PDF and DOCX upload
  - Document parsing and chunking
  - Knowledge-base retrieval
  - Outline-first article generation
  - Citation mapping and evidence inspection
  - Online editing and rewrite actions
  - DOCX, PDF, and Markdown export
- Non-goals:
  - Login and registration
  - Payments or memberships
  - Team collaboration
  - Multi-agent orchestration
- Core architecture rules:
  - Citation First
  - Outline First
  - Section by Section
  - Human-in-the-Loop
  - Provider Layer

## 2. Information Architecture

- `/workspace`
  - Default entry for drafting
  - Shows topic, outline, current section editor, and evidence panel
- `/upload`
  - Uploads source papers
  - Shows parsing, recovery, chunking, and processing state
- `/library`
  - Surfaces retrieval-ready evidence cards
  - Keeps title, section, page, and original excerpt visible
- `/settings`
  - Explains provider configuration
  - Shows runtime model status and architecture guardrails

## 3. User Journey

1. User uploads PDF or DOCX files.
2. System stores files locally, parses them, and creates chunks.
3. User enters a research topic.
4. System generates an outline first.
5. User edits the outline before drafting.
6. System generates one section at a time from retrieved evidence.
7. User inspects citations, edits text, and applies rewrite actions.
8. User exports the final draft.

## 4. Page Design

- Workspace:
  - Primary focus: current section drafting
  - Secondary context: outline control
  - Supporting panel: citation evidence
- Upload:
  - Primary focus: getting source files into the system
  - Supporting context: processing and recovery state
- Library:
  - Primary focus: evidence retrieval and inspection
- Settings:
  - Primary focus: provider configuration and runtime clarity

## 5. Component Hierarchy

- `AppShell`
- `SectionHeading`
- `Surface`
- `Button`
- `UploadPage`
- `LibraryPage`
- `WorkspacePage`
- `SettingsPage`

## 6. Technical Boundaries

- Frontend:
  - Next.js 15
  - TypeScript
  - TailwindCSS
  - Ant Design Icons
- Editor:
  - TipTap
- Provider abstraction:
  - `generate()`
  - `rewrite()`
  - `embedding()`
- Future reserved integrations:
  - MCP
  - Zotero
  - arXiv
  - Google Scholar

## 7. Edge Cases

- Parser returns zero chunks on low-quality PDFs.
- OCR recovery succeeds but extracted text quality is weak.
- Retrieval finds no usable evidence for a topic or section.
- User edits the outline before section generation.
- Export is requested before a valid draft exists.

## 8. Design Review

- Content-first layout is preserved.
- One primary action is visible per screen.
- The app avoids admin-dashboard styling.
- Citation evidence remains visible throughout drafting.
- Empty, loading, success, warning, and failure states are explicit.

## 9. Current Status

- Upload and processing are implemented.
- Parser recovery now retries with OCR when primary text extraction yields no chunks.
- Retrieval-backed outline and section generation are implemented.
- TipTap editing and rewrite actions are implemented.
- Export to Markdown, DOCX, and PDF is implemented.
- Settings and provider status are implemented.

## 10. Acceptance Notes

- If evidence is missing, generation must stay blocked.
- Business code must not hardcode a model vendor.
- Every generated paragraph must stay traceable to real evidence.
- The workspace should feel like a writing product, not an admin console.
