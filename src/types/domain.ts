export type DocumentFormat = "pdf" | "docx";

export type DocumentIngestionStatus =
  | "uploaded"
  | "queued"
  | "processing"
  | "ready"
  | "failed";

export type DocumentRecord = {
  id: string;
  title: string;
  authors: string[];
  year: number | null;
  pageCount: number | null;
  chunkCount: number | null;
  format?: DocumentFormat;
  originalFilename?: string;
  sizeBytes?: number;
  uploadedAt?: string;
  storagePath?: string;
  sourceType?: "seed" | "upload";
  status: DocumentIngestionStatus;
  statusLabel: string;
  summary: string;
  errorMessage?: string | null;
  processingWarnings?: string[];
  parserName?: string | null;
  processedAt?: string | null;
};

export type DocumentChunkRecord = {
  id: string;
  documentId: string;
  chunkIndex: number;
  pageNumber: number | null;
  sectionTitle: string | null;
  content: string;
  charCount: number;
};

export type OutlineSection = {
  id: string;
  title: string;
  goal: string;
  status: string;
};

export type WritingParagraph = {
  id: string;
  content: string;
  citations: string[];
};

export type WorkspaceProject = {
  topic: string;
  abstract: string;
};

export type WorkspaceSessionState = {
  projectId: string;
  articleId: string;
  topicDraft: string;
  topicCommitted: string;
  project: WorkspaceProject;
  outline: OutlineSection[];
  selectedSectionId: string | null;
  paragraphs: WritingParagraph[];
  draftSnapshot: WorkspaceDraftSnapshot | null;
  evidence: CitationEvidence[];
  updatedAt: string;
};

export type WorkspaceRewriteInstruction =
  | "rewrite"
  | "continue"
  | "shorten"
  | "expand"
  | "academic-style";

export type CitationEvidence = {
  id: string;
  label: string;
  documentTitle: string;
  sectionTitle: string;
  pageNumber: number | null;
  excerpt: string;
  documentId?: string;
  chunkIndex?: number;
};

export type LibraryEvidenceCard = {
  id: string;
  documentId: string;
  documentTitle: string;
  sectionTitle: string;
  pageNumber: number | null;
  excerpt: string;
  relevance: string;
  chunkIndex: number;
};

export type LibrarySearchResponse = {
  query: string;
  results: LibraryEvidenceCard[];
};

export type DocumentsListResponse = {
  documents: DocumentRecord[];
};

export type DocumentUploadResponse = {
  document: DocumentRecord;
};

export type DocumentProcessResponse = {
  document: DocumentRecord;
  chunksCreated: number;
};

export type WorkspaceProviderMeta = {
  provider: string;
  model: string;
  promptRule: string;
  mode: "outline" | "section" | "rewrite";
  source: "remote" | "fallback";
};

export type OutlineGenerationRequest = {
  topic: string;
};

export type OutlineGenerationResponse = {
  project: WorkspaceProject;
  outline: OutlineSection[];
  evidence: CitationEvidence[];
  provider: WorkspaceProviderMeta;
};

export type SectionGenerationRequest = {
  topic: string;
  section: OutlineSection;
};

export type SectionGenerationResponse = {
  section: OutlineSection;
  paragraphs: WritingParagraph[];
  evidence: CitationEvidence[];
  provider: WorkspaceProviderMeta;
};

export type WorkspaceRewriteRequest = {
  topic: string;
  instruction: WorkspaceRewriteInstruction;
  selection: string;
  evidence: CitationEvidence[];
};

export type WorkspaceRewriteResponse = {
  instruction: WorkspaceRewriteInstruction;
  selection: string;
  output: string;
  evidence: CitationEvidence[];
  provider: WorkspaceProviderMeta;
};

export type WorkspaceExportFormat = "markdown" | "docx" | "pdf";

export type WorkspaceDraftSnapshot = {
  title: string;
  html: string;
  text: string;
};

export type WorkspaceExportRequest = {
  topic: string;
  format: WorkspaceExportFormat;
  draft: WorkspaceDraftSnapshot;
  evidence: CitationEvidence[];
};

export type WorkspaceSessionResponse = {
  session: WorkspaceSessionState | null;
};

export type WorkspaceSessionSaveRequest = {
  session: WorkspaceSessionState;
};
