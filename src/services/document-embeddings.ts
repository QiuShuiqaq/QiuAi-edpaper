import "server-only";

import { isDatabaseEnabled } from "@/database/postgres";
import { replaceEmbeddingsInPostgres } from "@/database/postgres-document-store";
import { OpenAICompatibleProvider } from "@/providers/model-provider";
import type { DocumentChunkRecord } from "@/types/domain";

const provider = new OpenAICompatibleProvider();

export async function syncDocumentEmbeddings(chunks: DocumentChunkRecord[]) {
  if (!isDatabaseEnabled() || chunks.length === 0) {
    return [];
  }

  try {
    const embeddings = await provider.embedding({
      texts: chunks.map((chunk) => chunk.content),
    });

    if (embeddings.length !== chunks.length) {
      throw new Error("Embedding count does not match the chunk count.");
    }

    await replaceEmbeddingsInPostgres(
      chunks.map((chunk, index) => ({
        chunkId: chunk.id,
        embedding: embeddings[index],
      })),
    );

    return [];
  } catch (error) {
    return [
      error instanceof Error
        ? `Embedding 同步失败：${error.message}`
        : "Embedding 同步失败，当前将继续使用本地检索链路。",
    ];
  }
}
