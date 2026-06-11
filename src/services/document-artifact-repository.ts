import "server-only";

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  listDocumentChunksFromPostgres,
  replaceDocumentChunksInPostgres,
} from "@/database/postgres-document-store";
import type { DocumentChunkRecord } from "@/types/domain";

const storageRoot = process.env.DOCUMENTS_STORAGE_DIR
  ? path.resolve(process.cwd(), process.env.DOCUMENTS_STORAGE_DIR)
  : path.join(process.cwd(), "storage");
const artifactsRoot = path.join(storageRoot, "artifacts");

async function ensureArtifactsRoot() {
  await mkdir(artifactsRoot, { recursive: true });
}

function getChunksFilePath(documentId: string) {
  return path.join(artifactsRoot, `${documentId}.chunks.json`);
}

export async function writeDocumentChunks(
  documentId: string,
  chunks: DocumentChunkRecord[],
) {
  await ensureArtifactsRoot();
  await writeFile(
    getChunksFilePath(documentId),
    JSON.stringify(chunks, null, 2),
    "utf8",
  );
  await replaceDocumentChunksInPostgres(documentId, chunks);
}

export async function readDocumentChunks(documentId: string) {
  await ensureArtifactsRoot();

  try {
    const file = await readFile(getChunksFilePath(documentId), "utf8");
    const chunks = JSON.parse(file) as DocumentChunkRecord[];
    await replaceDocumentChunksInPostgres(documentId, chunks);
    return chunks;
  } catch {
    return listDocumentChunksFromPostgres(documentId);
  }
}
