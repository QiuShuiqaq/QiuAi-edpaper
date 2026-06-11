import "server-only";

import { readDocumentChunks } from "@/services/document-artifact-repository";
import { listStoredDocuments } from "@/services/document-repository";
import { createEvidenceCard } from "@/services/library-search";

export async function getLibraryData() {
  const documents = await listStoredDocuments();
  const chunkGroups = await Promise.all(
    documents.map(async (document) => ({
      document,
      chunks: await readDocumentChunks(document.id),
    })),
  );

  const evidenceCards = chunkGroups
    .filter((group) => group.chunks.length > 0)
    .flatMap((group) =>
      group.chunks.slice(0, 3).map((chunk) =>
        createEvidenceCard(
          group.document,
          chunk,
          "可直接用于搜索、引用映射与章节级生成。",
        ),
      ),
    )
    .slice(0, 8);

  return {
    documents,
    evidenceCards,
  };
}
