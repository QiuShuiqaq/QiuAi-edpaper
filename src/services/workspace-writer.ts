import "server-only";

import { randomUUID } from "node:crypto";
import { OpenAICompatibleProvider } from "@/providers/model-provider";
import { searchLibraryEvidence } from "@/services/library-search";
import type {
  CitationEvidence,
  OutlineGenerationResponse,
  OutlineSection,
  SectionGenerationResponse,
  WorkspaceRewriteInstruction,
  WorkspaceRewriteRequest,
  WorkspaceRewriteResponse,
  WritingParagraph,
  WorkspaceProviderMeta,
} from "@/types/domain";
import type { EvidenceReference, ProviderInvocation } from "@/types/provider";

const provider = new OpenAICompatibleProvider();

const sectionStatus = {
  ready: "Ready",
  queued: "Queued",
  drafted: "Drafted",
} as const;

function createEvidenceReferences(topic: string) {
  return searchLibraryEvidence(topic);
}

function toEvidenceReference(evidence: CitationEvidence & { documentId: string; chunkIndex: number }): EvidenceReference {
  return {
    documentId: evidence.documentId,
    documentTitle: evidence.documentTitle,
    sectionTitle: evidence.sectionTitle,
    pageNumber: evidence.pageNumber,
    chunkText: evidence.excerpt,
    chunkIndex: evidence.chunkIndex,
  };
}

type SearchEvidenceLike = Awaited<ReturnType<typeof searchLibraryEvidence>>[number];

function mapEvidence(evidenceCards: SearchEvidenceLike[]): (CitationEvidence & {
  documentId: string;
  chunkIndex: number;
})[] {
  return evidenceCards.map((item, index) => ({
    id: `citation-${index + 1}`,
    label: `[${index + 1}]`,
    documentId: item.documentId,
    documentTitle: item.documentTitle,
    sectionTitle: item.sectionTitle,
    pageNumber: item.pageNumber,
    excerpt: item.excerpt,
    chunkIndex: item.chunkIndex,
  }));
}

function buildOutline(topic: string, evidenceCount: number): OutlineSection[] {
  const sections = [
    {
      title: "Introduction",
      goal: `Define the research scope around "${topic}" and explain why evidence-grounded academic writing matters.`,
    },
    {
      title: "Related Work",
      goal: "Compare the retrieved literature, focusing on retrieval quality, citation grounding, and writing assistance.",
    },
    {
      title: "Design Principles",
      goal: "Summarize citation-first, outline-first, and human-in-the-loop requirements for the workspace.",
    },
    {
      title: "Discussion",
      goal: "Analyze remaining limitations, retrieval gaps, and operational tradeoffs in the MVP architecture.",
    },
  ];

  return sections.map((section, index) => ({
    id: `outline-${index + 1}`,
    title: section.title,
    goal:
      index === 1 && evidenceCount > 0
        ? `${section.goal} Prioritize arguments supported by the current evidence set.`
        : section.goal,
    status: index === 0 ? sectionStatus.ready : sectionStatus.queued,
  }));
}

function createProviderMeta(providerResult: ProviderInvocation): WorkspaceProviderMeta {
  return {
    provider: providerResult.provider,
    model: providerResult.model,
    promptRule: providerResult.promptRule,
    mode: providerResult.mode ?? "outline",
    source: providerResult.source,
  };
}

function parseJsonBlock(text: string) {
  const normalized = text.trim();

  if (!normalized) {
    return null;
  }

  const fencedMatch = normalized.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates = [
    normalized,
    fencedMatch?.[1]?.trim() ?? null,
    normalized.slice(
      Math.max(normalized.indexOf("{"), 0),
      normalized.lastIndexOf("}") + 1,
    ),
  ].filter((candidate): candidate is string => Boolean(candidate));

  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate) as unknown;
    } catch {
      continue;
    }
  }

  return null;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function parseOutlineFromProviderOutput(
  output: string,
  topic: string,
): Pick<OutlineGenerationResponse, "project" | "outline"> | null {
  const payload = parseJsonBlock(output);

  if (
    typeof payload !== "object" ||
    payload === null ||
    !("abstract" in payload) ||
    !("outline" in payload) ||
    !isNonEmptyString(payload.abstract) ||
    !Array.isArray(payload.outline)
  ) {
    return null;
  }

  const outline = payload.outline
    .map((item, index) => {
      if (
        typeof item !== "object" ||
        item === null ||
        !("title" in item) ||
        !("goal" in item) ||
        !isNonEmptyString(item.title) ||
        !isNonEmptyString(item.goal)
      ) {
        return null;
      }

      const nextSection: OutlineSection = {
        id: `outline-${index + 1}`,
        title: item.title.trim(),
        goal: item.goal.trim(),
        status: index === 0 ? sectionStatus.ready : sectionStatus.queued,
      };

      return nextSection;
    })
    .filter((item): item is OutlineSection => item !== null);

  if (outline.length === 0) {
    return null;
  }

  return {
    project: {
      topic,
      abstract: payload.abstract.trim(),
    },
    outline,
  };
}

export async function generateWorkspaceOutline(
  topic: string,
): Promise<OutlineGenerationResponse> {
  const trimmedTopic = topic.trim();

  if (!trimmedTopic) {
    throw new Error("生成大纲前必须提供研究主题。");
  }

  const evidenceCards = await createEvidenceReferences(trimmedTopic);

  if (evidenceCards.length === 0) {
    throw new Error(
      "当前主题未检索到可用证据，请先完善检索结果，再生成大纲。",
    );
  }

  const evidence = mapEvidence(evidenceCards.slice(0, 4));
  const providerResult = await provider.generate({
    mode: "outline",
    topic: trimmedTopic,
    evidence: evidence.map(toEvidenceReference),
  });
  const providerOutline =
    providerResult.source === "remote"
      ? parseOutlineFromProviderOutput(providerResult.output, trimmedTopic)
      : null;

  return {
    project: providerOutline?.project ?? {
      topic: trimmedTopic,
      abstract:
        "当前项目草稿仅基于已检索文献证据生成，并遵循逐章节写作流程。",
    },
    outline: providerOutline?.outline ?? buildOutline(trimmedTopic, evidence.length),
    evidence,
    provider: createProviderMeta(providerResult),
  };
}

function buildParagraphs(
  section: OutlineSection,
  evidence: (CitationEvidence & { documentId: string; chunkIndex: number })[],
): WritingParagraph[] {
  const primary = evidence[0];
  const secondary = evidence[1] ?? evidence[0];

  return [
    {
      id: randomUUID(),
      content: `${section.title} should begin from retrieved evidence rather than unsupported claims. ${primary.excerpt} ${primary.label}`,
      citations: [primary.label],
    },
    {
      id: randomUUID(),
      content: `The current evidence set also shows that section-aware retrieval and transparent source exposure improve revision quality and citation traceability. ${secondary.excerpt} ${secondary.label}`,
      citations: [secondary.label],
    },
    {
      id: randomUUID(),
      content: `In this workspace, every generated paragraph remains tied to evidence so the user can inspect the source before rewriting or exporting. ${primary.label} ${secondary.label}`,
      citations: [primary.label, secondary.label],
    },
  ];
}

function extractCitationLabels(text: string, evidence: CitationEvidence[]) {
  const labels = evidence.map((item) => item.label);
  const matched = labels.filter((label) => text.includes(label));

  return matched.length > 0
    ? matched
    : evidence[0]
      ? [evidence[0].label]
      : [];
}

function normalizeParagraphText(text: string, evidence: CitationEvidence[]) {
  const normalized = text.replace(/\s+/g, " ").trim();

  if (!normalized) {
    return null;
  }

  return appendCitationLabels(normalized, evidence);
}

function parseParagraphsFromProviderOutput(
  output: string,
  evidence: (CitationEvidence & { documentId: string; chunkIndex: number })[],
): WritingParagraph[] | null {
  const payload = parseJsonBlock(output);
  const paragraphsFromJson =
    typeof payload === "object" &&
    payload !== null &&
    "paragraphs" in payload &&
    Array.isArray(payload.paragraphs)
      ? payload.paragraphs
      : null;

  const candidates = paragraphsFromJson?.filter(isNonEmptyString) ?? output.split(/\n\s*\n/);
  const paragraphs = candidates
    .map((item) => normalizeParagraphText(item, evidence))
    .filter((item): item is string => item !== null)
    .map((content) => ({
      id: randomUUID(),
      content,
      citations: extractCitationLabels(content, evidence),
    }));

  return paragraphs.length > 0 ? paragraphs : null;
}

export async function generateWorkspaceSection(
  topic: string,
  section: OutlineSection,
): Promise<SectionGenerationResponse> {
  const trimmedTopic = topic.trim();

  if (!trimmedTopic) {
    throw new Error("生成章节前必须提供研究主题。");
  }

  if (!section.title.trim()) {
    throw new Error("生成前必须提供章节标题。");
  }

  const evidenceCards = await createEvidenceReferences(
    `${trimmedTopic} ${section.title} ${section.goal}`,
  );

  if (evidenceCards.length === 0) {
    throw new Error(
      "当前章节未检索到可用证据，请补充检索上下文后再生成。",
    );
  }

  const evidence = mapEvidence(evidenceCards.slice(0, 3));
  const providerResult = await provider.generate({
    mode: "section",
    topic: `${trimmedTopic} :: ${section.title}`,
    evidence: evidence.map(toEvidenceReference),
  });
  const paragraphs =
    providerResult.source === "remote"
      ? parseParagraphsFromProviderOutput(providerResult.output, evidence)
      : null;

  return {
    section: {
      ...section,
      status: sectionStatus.drafted,
    },
    paragraphs: paragraphs ?? buildParagraphs(section, evidence),
    evidence,
    provider: createProviderMeta(providerResult),
  };
}

function appendCitationLabels(text: string, evidence: CitationEvidence[]) {
  const labels = evidence.slice(0, 2).map((item) => item.label);

  if (labels.length === 0) {
    return text;
  }

  const suffix = labels.join(" ");
  return text.includes(suffix) ? text : `${text} ${suffix}`.trim();
}

function normalizeSelection(selection: string) {
  return selection.replace(/\s+/g, " ").trim();
}

function getRewriteOutput(
  providerResult: ProviderInvocation,
  selection: string,
  instruction: WorkspaceRewriteInstruction,
  evidence: CitationEvidence[],
) {
  if (providerResult.source === "remote" && providerResult.output.trim()) {
    return appendCitationLabels(normalizeSelection(providerResult.output), evidence);
  }

  return transformSelection(selection, instruction, evidence);
}

function transformSelection(
  selection: string,
  instruction: WorkspaceRewriteInstruction,
  evidence: CitationEvidence[],
) {
  const normalized = normalizeSelection(selection);

  switch (instruction) {
    case "rewrite":
      return appendCitationLabels(
        `这段内容可以在保持证据支撑结论不变的前提下，改写得更清晰：${normalized}`,
        evidence,
      );
    case "continue":
      return appendCitationLabels(
        "基于同一组证据，可以继续展开论证，并把已引用发现与当前章节目标衔接起来。",
        evidence,
      );
    case "shorten":
      return appendCitationLabels(
        `这条有证据支撑的观点可以表达得更简洁：${normalized.slice(0, 180)}`,
        evidence,
      );
    case "expand":
      return appendCitationLabels(
        `这条观点可以进一步扩展，补充检索背景、来源章节以及证据如何支撑当前论点：${normalized}`,
        evidence,
      );
    case "academic-style":
      return appendCitationLabels(
        `从学术写作表达来看，这段论述应保持客观、中立、可追溯，并明确由检索证据支撑：${normalized}`,
        evidence,
      );
    default:
      return appendCitationLabels(normalized, evidence);
  }
}

export async function rewriteWorkspaceSelection(
  input: WorkspaceRewriteRequest,
): Promise<WorkspaceRewriteResponse> {
  const topic = input.topic.trim();
  const selection = normalizeSelection(input.selection);

  if (!topic) {
    throw new Error("执行 AI 写作操作前必须提供研究主题。");
  }

  if (!selection) {
    throw new Error("执行 AI 写作操作前，请先选中一个段落或片段。");
  }

  if (input.evidence.length === 0) {
    throw new Error("改写生成内容前必须先提供证据。");
  }

  const providerResult = await provider.rewrite({
    instruction: input.instruction,
    selection,
    evidence: input.evidence
      .filter(
        (item): item is CitationEvidence & { documentId: string; chunkIndex: number } =>
          typeof item.documentId === "string" && typeof item.chunkIndex === "number",
      )
      .map(toEvidenceReference),
  });

  return {
    instruction: input.instruction,
    selection,
    output: getRewriteOutput(
      providerResult,
      selection,
      input.instruction,
      input.evidence,
    ),
    evidence: input.evidence,
    provider: createProviderMeta(providerResult),
  };
}
