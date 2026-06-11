import "server-only";

import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  acceptedDocumentMimeTypes,
  getDocumentFormat,
  getDocumentStatusLabel,
} from "@/lib/document-utils";
import {
  findDocumentInPostgres,
  listDocumentsFromPostgres,
  upsertDocumentInPostgres,
} from "@/database/postgres-document-store";
import type { DocumentRecord } from "@/types/domain";

const MAX_UPLOAD_SIZE_BYTES =
  Number(process.env.MAX_UPLOAD_SIZE_BYTES ?? "") || 100 * 1024 * 1024;
const storageRoot = process.env.DOCUMENTS_STORAGE_DIR
  ? path.resolve(process.cwd(), process.env.DOCUMENTS_STORAGE_DIR)
  : path.join(process.cwd(), "storage");
const uploadsRoot = path.join(storageRoot, "uploads");
const documentsIndexPath = path.join(storageRoot, "documents.json");

async function ensureStorage() {
  await mkdir(uploadsRoot, { recursive: true });

  try {
    await readFile(documentsIndexPath, "utf8");
  } catch {
    await writeFile(documentsIndexPath, "[]", "utf8");
  }
}

async function readDocumentsIndex() {
  await ensureStorage();
  const file = await readFile(documentsIndexPath, "utf8");
  const documents = JSON.parse(file) as DocumentRecord[];

  return documents.sort((left, right) =>
    (right.uploadedAt ?? "").localeCompare(left.uploadedAt ?? ""),
  );
}

async function writeDocumentsIndex(documents: DocumentRecord[]) {
  await ensureStorage();
  await writeFile(documentsIndexPath, JSON.stringify(documents, null, 2), "utf8");
}

async function syncDocumentsToPostgres(documents: DocumentRecord[]) {
  for (const document of documents) {
    await upsertDocumentInPostgres(document);
  }
}

function resolveAbsoluteStoragePath(relativeStoragePath: string) {
  return path.join(storageRoot, ...relativeStoragePath.split("/"));
}

function sanitizeFilenamePart(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[^\w\u4e00-\u9fa5-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
}

function createDocumentTitle(filename: string) {
  return filename.replace(/\.[^.]+$/, "").trim() || "未命名文档";
}

function formatMaxUploadSize() {
  const valueInMb = MAX_UPLOAD_SIZE_BYTES / (1024 * 1024);
  return Number.isInteger(valueInMb) ? `${valueInMb}MB` : `${valueInMb.toFixed(1)}MB`;
}

function validateDocumentFile(file: File) {
  const format = getDocumentFormat(file.name);

  if (!format) {
    throw new Error("仅支持上传 PDF 或 DOCX 文件。");
  }

  if (file.type && !acceptedDocumentMimeTypes.includes(file.type)) {
    throw new Error("文件类型不受支持，请上传 PDF 或 DOCX。");
  }

  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    throw new Error(`单个文件大小不能超过 ${formatMaxUploadSize()}。`);
  }

  return format;
}

export async function listStoredDocuments() {
  const localDocuments = await readDocumentsIndex();

  if (localDocuments.length > 0) {
    await syncDocumentsToPostgres(localDocuments);
    return localDocuments;
  }

  return listDocumentsFromPostgres();
}

export async function findStoredDocument(documentId: string) {
  const documents = await readDocumentsIndex();
  const localDocument =
    documents.find((document) => document.id === documentId) ?? null;

  if (localDocument) {
    await upsertDocumentInPostgres(localDocument);
    return localDocument;
  }

  return findDocumentInPostgres(documentId);
}

export async function updateStoredDocument(
  documentId: string,
  patch: Partial<DocumentRecord>,
) {
  const documents = await readDocumentsIndex();
  const index = documents.findIndex((document) => document.id === documentId);

  if (index !== -1) {
    const updatedDocument: DocumentRecord = {
      ...documents[index],
      ...patch,
    };

    documents[index] = updatedDocument;
    await writeDocumentsIndex(documents);
    await upsertDocumentInPostgres(updatedDocument);

    return updatedDocument;
  }

  const databaseDocument = await findDocumentInPostgres(documentId);

  if (!databaseDocument) {
    throw new Error("文档不存在，无法更新状态。");
  }

  const updatedDocument: DocumentRecord = {
    ...databaseDocument,
    ...patch,
  };

  await upsertDocumentInPostgres(updatedDocument);
  return updatedDocument;
}

export function getStoredDocumentAbsolutePath(document: DocumentRecord) {
  if (!document.storagePath) {
    throw new Error("文档缺少存储路径。");
  }

  return resolveAbsoluteStoragePath(document.storagePath);
}

export async function saveUploadedDocument(file: File) {
  const format = validateDocumentFile(file);
  const uploadedAt = new Date().toISOString();
  const documentId = randomUUID();
  const safeBaseName = sanitizeFilenamePart(createDocumentTitle(file.name));
  const savedFilename = `${safeBaseName || "document"}-${documentId}.${format}`;
  const absoluteStoragePath = path.join(uploadsRoot, savedFilename);
  const relativeStoragePath = path.posix.join("uploads", savedFilename);
  const buffer = Buffer.from(await file.arrayBuffer());
  const documents = await readDocumentsIndex();

  await writeFile(absoluteStoragePath, buffer);

  const document: DocumentRecord = {
    id: documentId,
    title: createDocumentTitle(file.name),
    authors: [],
    year: null,
    pageCount: null,
    chunkCount: null,
    format,
    originalFilename: file.name,
    sizeBytes: file.size,
    uploadedAt,
    storagePath: relativeStoragePath,
    sourceType: "upload",
    status: "queued",
    statusLabel: getDocumentStatusLabel("queued"),
    summary: "文档已保存，等待进入解析、分块与知识库构建流程。",
    errorMessage: null,
    processingWarnings: [],
  };

  await writeDocumentsIndex([document, ...documents]);
  await upsertDocumentInPostgres(document);

  return document;
}
