import "server-only";

import { searchDocumentChunksByEmbedding } from "@/database/postgres-document-store";
import { OpenAICompatibleProvider } from "@/providers/model-provider";
import { readDocumentChunks } from "@/services/document-artifact-repository";
import { listStoredDocuments } from "@/services/document-repository";
import type {
  DocumentChunkRecord,
  DocumentRecord,
  LibraryEvidenceCard,
} from "@/types/domain";

const provider = new OpenAICompatibleProvider();

export function normalizeText(value: string) {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

function tokenizeQuery(query: string) {
  return Array.from(
    new Set(
      normalizeText(query)
        .split(/[\s,.;:!?()[\]{}"'\/\\|+-]+/)
        .map((token) => token.trim())
        .filter((token) => token.length > 0),
    ),
  );
}

export function truncateExcerpt(content: string) {
  return content.length > 220 ? `${content.slice(0, 220).trim()}...` : content;
}

export function createEvidenceCard(
  document: DocumentRecord,
  chunk: DocumentChunkRecord,
  relevance: string,
): LibraryEvidenceCard {
  return {
    id: `${document.id}-${chunk.id}`,
    documentId: document.id,
    documentTitle: document.title,
    sectionTitle: chunk.sectionTitle ?? "未命名章节",
    pageNumber: chunk.pageNumber,
    excerpt: truncateExcerpt(chunk.content),
    relevance,
    chunkIndex: chunk.chunkIndex,
  };
}

function buildVectorRelevanceReason(
  chunk: DocumentChunkRecord,
  similarity: number,
) {
  const sectionText = `章节：${chunk.sectionTitle ?? "未命名章节"}。`;
  const pageText =
    chunk.pageNumber !== null
      ? `页码：第 ${chunk.pageNumber} 页。`
      : "页码信息待补充。";
  const similarityText = `向量相似度：${similarity.toFixed(3)}。`;

  return `${sectionText}${pageText}${similarityText}结果由 pgvector 相似度检索返回，可直接用于引用绑定与章节写作。`;
}

function scoreChunk(
  query: string,
  tokens: string[],
  document: DocumentRecord,
  chunk: DocumentChunkRecord,
) {
  const normalizedQuery = normalizeText(query);
  const title = normalizeText(document.title);
  const sectionTitle = normalizeText(chunk.sectionTitle ?? "");
  const content = normalizeText(chunk.content);

  let score = 0;
  const matchedTokens: string[] = [];

  if (title.includes(normalizedQuery)) {
    score += 8;
  }

  if (sectionTitle.includes(normalizedQuery)) {
    score += 7;
  }

  if (content.includes(normalizedQuery)) {
    score += 10;
  }

  for (const token of tokens) {
    let tokenScore = 0;

    if (title.includes(token)) {
      tokenScore += 4;
    }

    if (sectionTitle.includes(token)) {
      tokenScore += 3;
    }

    if (content.includes(token)) {
      tokenScore += 2;
    }

    if (tokenScore > 0) {
      matchedTokens.push(token);
      score += tokenScore;
    }
  }

  return {
    score,
    matchedTokens,
  };
}

function buildRelevanceReason(
  chunk: DocumentChunkRecord,
  matchedTokens: string[],
) {
  const uniqueTokens = Array.from(new Set(matchedTokens)).slice(0, 3);
  const tokenText =
    uniqueTokens.length > 0 ? `命中术语：${uniqueTokens.join("、")}。` : "";
  const sectionText = `章节：${chunk.sectionTitle ?? "未命名章节"}。`;
  const pageText =
    chunk.pageNumber !== null
      ? `页码：第 ${chunk.pageNumber} 页。`
      : "页码信息待补充。";

  return `${tokenText}${sectionText}${pageText}可直接用于证据映射、引用绑定与章节写作。`;
}

async function searchLibraryEvidenceLocally(query: string) {
  const normalizedQuery = query.trim();

  if (!normalizedQuery) {
    return [];
  }

  const tokens = tokenizeQuery(normalizedQuery);
  const documents = await listStoredDocuments();
  const readyDocuments = documents.filter(
    (document) => document.status === "ready" && (document.chunkCount ?? 0) > 0,
  );

  const chunkGroups = await Promise.all(
    readyDocuments.map(async (document) => ({
      document,
      chunks: await readDocumentChunks(document.id),
    })),
  );

  return chunkGroups
    .flatMap(({ document, chunks }) =>
      chunks
        .map((chunk) => {
          const { score, matchedTokens } = scoreChunk(
            normalizedQuery,
            tokens,
            document,
            chunk,
          );

          if (score <= 0) {
            return null;
          }

          return {
            score,
            evidence: createEvidenceCard(
              document,
              chunk,
              buildRelevanceReason(chunk, matchedTokens),
            ),
          };
        })
        .filter((result): result is { score: number; evidence: LibraryEvidenceCard } =>
          result !== null,
        ),
    )
    .sort((left, right) => right.score - left.score)
    .slice(0, 12)
    .map((result) => result.evidence);
}

async function searchLibraryEvidenceByVector(query: string) {
  const embeddingResult = await provider.embedding({
    texts: [query],
  });
  const queryEmbedding = embeddingResult[0]?.vector;

  if (!queryEmbedding || queryEmbedding.length === 0) {
    return [];
  }

  const matches = await searchDocumentChunksByEmbedding(queryEmbedding, 12);

  return matches.map((match) =>
    createEvidenceCard(
      match.document,
      match.chunk,
      buildVectorRelevanceReason(match.chunk, match.similarity),
    ),
  );
}

export async function searchLibraryEvidence(query: string) {
  const normalizedQuery = query.trim();

  if (!normalizedQuery) {
    return [];
  }

  try {
    const vectorResults = await searchLibraryEvidenceByVector(normalizedQuery);

    if (vectorResults.length > 0) {
      return vectorResults;
    }
  } catch {
    // Fall back to the existing local scoring path if pgvector search is unavailable.
  }

  return searchLibraryEvidenceLocally(normalizedQuery);
}
