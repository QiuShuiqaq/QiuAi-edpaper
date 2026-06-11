import type {
  CitationEvidence,
  DocumentRecord,
  OutlineSection,
  WritingParagraph,
} from "@/types/domain";

export const ingestionPipeline = [
  {
    title: "Document Parsing",
    description:
      "Use Docling to extract readable text, section structure, and source-ready metadata from uploaded files.",
  },
  {
    title: "Semantic Chunking",
    description:
      "Split content by section and argument boundary so each chunk remains coherent enough for retrieval and citation mapping.",
  },
  {
    title: "Vector Preparation",
    description:
      "Prepare chunks and metadata for PostgreSQL plus pgvector so retrieval can move from local development storage to production persistence.",
  },
  {
    title: "Evidence Readiness",
    description:
      "Every retrieval result must preserve document title, section title, page reference, and the original excerpt.",
  },
];

export const uploadedDocuments: DocumentRecord[] = [
  {
    id: "doc-1",
    title: "Large Language Models for Scientific Discovery",
    authors: ["J. Wang", "L. Chen"],
    year: 2025,
    pageCount: 18,
    chunkCount: 42,
    status: "ready",
    statusLabel: "Ready",
    summary:
      "Focuses on how large language models support scientific workflows, along with evaluation limits and reliability concerns.",
    processingWarnings: [],
  },
  {
    id: "doc-2",
    title: "Retrieval-Augmented Generation in Academic Search",
    authors: ["Y. Zhou", "M. Xu"],
    year: 2024,
    pageCount: 23,
    chunkCount: 51,
    status: "queued",
    statusLabel: "Queued",
    summary:
      "Discusses how retrieval-augmented generation can improve academic search, evidence alignment, and explainable writing support.",
    processingWarnings: [],
  },
  {
    id: "doc-3",
    title: "Human-in-the-Loop Writing Assistance Systems",
    authors: ["S. Li", "K. Huang"],
    year: 2024,
    pageCount: 14,
    chunkCount: 29,
    status: "ready",
    statusLabel: "Ready",
    summary:
      "Emphasizes user control, editability, and evidence visibility inside AI-assisted writing systems.",
    processingWarnings: [],
  },
];

export const evidenceCards = [
  {
    id: "evi-1",
    documentTitle: "Retrieval-Augmented Generation in Academic Search",
    sectionTitle: "3.2 Evidence Grounding",
    pageNumber: 9,
    excerpt:
      "The study shows that section-aware chunking reduces citation mismatch by keeping each retrieval unit aligned with a coherent argumentative boundary.",
    relevance:
      "Directly supports the citation-first architecture by showing why chunk boundaries matter for grounded generation.",
  },
  {
    id: "evi-2",
    documentTitle: "Human-in-the-Loop Writing Assistance Systems",
    sectionTitle: "4. User Control",
    pageNumber: 11,
    excerpt:
      "Participants preferred systems that expose source evidence next to generated text, because transparent grounding lowered revision effort.",
    relevance:
      "Supports the product decision to keep original evidence visible beside AI-assisted writing output.",
  },
];

export const activeProject = {
  topic:
    "Evidence-grounded Chinese academic writing workflows for literature review generation",
  abstract:
    "This mock project explores how retrieval, traceable citations, and human-guided editing can work together to improve the quality and trustworthiness of AI-assisted academic writing.",
};

export const writingActions = [
  "Generate",
  "Continue",
  "Rewrite",
  "Expand",
  "Shorten",
  "Academic Style",
];

export const articleOutline: OutlineSection[] = [
  {
    id: "outline-1",
    title: "Introduction",
    goal:
      "Define the problem space and explain why academic writing needs stronger evidence constraints than general-purpose chat generation.",
    status: "Confirmed",
  },
  {
    id: "outline-2",
    title: "Related Work",
    goal:
      "Compare RAG systems, writing assistants, and explainable citation interfaces across the current literature.",
    status: "Drafting",
  },
  {
    id: "outline-3",
    title: "Design Principles",
    goal:
      "Summarize Citation First, Outline First, and Human-in-the-Loop as the core architecture principles of the workspace.",
    status: "Queued",
  },
  {
    id: "outline-4",
    title: "Discussion",
    goal:
      "Analyze limitations, likely failure modes, and future expansion paths for a reliable academic writing workspace.",
    status: "Queued",
  },
];

export const writingDraft: WritingParagraph[] = [
  {
    id: "para-1",
    content:
      "Existing research consistently suggests that academic writing systems should be evaluated not only on fluency, but also on whether each claim remains explicitly grounded in retrievable evidence.[1] [2]",
    citations: ["[1]", "[2]"],
  },
  {
    id: "para-2",
    content:
      "Unlike open-ended question answering, literature review writing depends on stable paragraph boundaries, which is why section-aware chunking can reduce citation mismatch during retrieval and generation.[1]",
    citations: ["[1]"],
  },
  {
    id: "para-3",
    content:
      "Human-in-the-loop revision is not merely a fallback for weak generation. It is a core design requirement for preserving user control, traceability, and confidence in evidence-backed writing.[2]",
    citations: ["[2]"],
  },
];

export const citationEvidence: CitationEvidence[] = [
  {
    id: "cite-1",
    label: "[1]",
    documentTitle: "Retrieval-Augmented Generation in Academic Search",
    sectionTitle: "3.2 Evidence Grounding",
    pageNumber: 9,
    excerpt:
      "Section-aware chunking reduces citation mismatch by preserving a coherent argumentative boundary for retrieval and generation.",
  },
  {
    id: "cite-2",
    label: "[2]",
    documentTitle: "Human-in-the-Loop Writing Assistance Systems",
    sectionTitle: "4. User Control",
    pageNumber: 11,
    excerpt:
      "Transparent grounding lowers revision effort and improves trust in AI-assisted writing environments.",
  },
];

export const providerCards = [
  {
    name: "DeepSeek",
    status: "Default",
    description:
      "Recommended for Chinese academic writing because it balances quality and inference cost behind the OpenAI-compatible provider boundary.",
  },
  {
    name: "OpenAI",
    status: "Switchable",
    description:
      "Acts as a compatible alternative provider without changing business-layer generation code.",
  },
  {
    name: "OpenRouter",
    status: "Reserved",
    description:
      "Prepared for future multi-provider routing experiments while keeping the same provider-layer contract.",
  },
  {
    name: "Azure OpenAI",
    status: "Reserved",
    description:
      "Kept as an extension path for enterprise deployment and compliance-focused infrastructure.",
  },
];
