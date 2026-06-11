import "server-only";

import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { ensurePostgresSchema, getPostgresPool, isDatabaseEnabled } from "@/database/postgres";
import type { DocumentChunkRecord, DocumentRecord } from "@/types/domain";
import type { EmbeddingVector } from "@/types/provider";

function toPgStringArray(value: string[] | undefined) {
  return value ?? [];
}

function toPgWarningsJson(value: string[] | undefined) {
  return JSON.stringify(value ?? []);
}

function mapDocumentRow(row: Record<string, unknown>): DocumentRecord {
  return {
    id: String(row.id),
    title: String(row.title),
    authors: Array.isArray(row.authors) ? row.authors.map(String) : [],
    year:
      typeof row.year === "number"
        ? row.year
        : row.year === null
          ? null
          : Number(row.year ?? null),
    pageCount:
      typeof row.page_count === "number"
        ? row.page_count
        : row.page_count === null
          ? null
          : Number(row.page_count ?? null),
    chunkCount:
      typeof row.chunk_count === "number"
        ? row.chunk_count
        : row.chunk_count === null
          ? null
          : Number(row.chunk_count ?? null),
    format:
      row.format === "pdf" || row.format === "docx"
        ? row.format
        : undefined,
    originalFilename:
      typeof row.original_filename === "string" ? row.original_filename : undefined,
    sizeBytes:
      typeof row.size_bytes === "number"
        ? row.size_bytes
        : row.size_bytes === null || row.size_bytes === undefined
          ? undefined
          : Number(row.size_bytes),
    uploadedAt:
      typeof row.uploaded_at === "string"
        ? row.uploaded_at
        : row.uploaded_at instanceof Date
          ? row.uploaded_at.toISOString()
          : undefined,
    storagePath:
      typeof row.storage_path === "string" ? row.storage_path : undefined,
    sourceType:
      row.source_type === "seed" || row.source_type === "upload"
        ? row.source_type
        : undefined,
    status:
      row.status === "uploaded" ||
      row.status === "queued" ||
      row.status === "processing" ||
      row.status === "ready" ||
      row.status === "failed"
        ? row.status
        : "queued",
    statusLabel: String(row.status_label ?? ""),
    summary: String(row.summary ?? ""),
    errorMessage:
      typeof row.error_message === "string" ? row.error_message : null,
    processingWarnings:
      typeof row.processing_warnings_json === "string"
        ? (JSON.parse(row.processing_warnings_json) as string[])
        : Array.isArray(row.processing_warnings_json)
          ? row.processing_warnings_json.map(String)
          : [],
    parserName: typeof row.parser_name === "string" ? row.parser_name : null,
    processedAt:
      typeof row.processed_at === "string"
        ? row.processed_at
        : row.processed_at instanceof Date
          ? row.processed_at.toISOString()
          : null,
  };
}

function mapChunkRow(row: Record<string, unknown>): DocumentChunkRecord {
  return {
    id: String(row.id),
    documentId: String(row.document_id),
    chunkIndex:
      typeof row.chunk_index === "number"
        ? row.chunk_index
        : Number(row.chunk_index),
    pageNumber:
      typeof row.page_number === "number"
        ? row.page_number
        : row.page_number === null
          ? null
          : Number(row.page_number),
    sectionTitle:
      typeof row.section_title === "string" ? row.section_title : null,
    content: String(row.chunk_text),
    charCount:
      typeof row.char_count === "number"
        ? row.char_count
        : Number(row.char_count ?? 0),
  };
}

async function withClient<T>(work: (client: PoolClient) => Promise<T>) {
  await ensurePostgresSchema();
  const pool = getPostgresPool();
  const client = await pool.connect();

  try {
    return await work(client);
  } finally {
    client.release();
  }
}

export async function listDocumentsFromPostgres() {
  if (!isDatabaseEnabled()) {
    return [];
  }

  return withClient(async (client) => {
    const result = await client.query(
      `
        select *
        from documents
        order by uploaded_at desc
      `,
    );

    return result.rows.map((row) => mapDocumentRow(row));
  });
}

export async function findDocumentInPostgres(documentId: string) {
  if (!isDatabaseEnabled()) {
    return null;
  }

  return withClient(async (client) => {
    const result = await client.query(
      `
        select *
        from documents
        where id = $1
        limit 1
      `,
      [documentId],
    );

    const row = result.rows[0];
    return row ? mapDocumentRow(row) : null;
  });
}

export async function upsertDocumentInPostgres(document: DocumentRecord) {
  if (!isDatabaseEnabled()) {
    return;
  }

  await withClient(async (client) => {
    await client.query(
      `
        insert into documents (
          id,
          title,
          authors,
          year,
          page_count,
          chunk_count,
          format,
          original_filename,
          size_bytes,
          uploaded_at,
          storage_path,
          source_type,
          status,
          status_label,
          summary,
          error_message,
          processing_warnings_json,
          parser_name,
          processed_at
        ) values (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
          $11, $12, $13, $14, $15, $16, $17::jsonb, $18, $19
        )
        on conflict (id) do update set
          title = excluded.title,
          authors = excluded.authors,
          year = excluded.year,
          page_count = excluded.page_count,
          chunk_count = excluded.chunk_count,
          format = excluded.format,
          original_filename = excluded.original_filename,
          size_bytes = excluded.size_bytes,
          uploaded_at = excluded.uploaded_at,
          storage_path = excluded.storage_path,
          source_type = excluded.source_type,
          status = excluded.status,
          status_label = excluded.status_label,
          summary = excluded.summary,
          error_message = excluded.error_message,
          processing_warnings_json = excluded.processing_warnings_json,
          parser_name = excluded.parser_name,
          processed_at = excluded.processed_at
      `,
      [
        document.id,
        document.title,
        toPgStringArray(document.authors),
        document.year,
        document.pageCount,
        document.chunkCount,
        document.format ?? null,
        document.originalFilename ?? document.title,
        document.sizeBytes ?? null,
        document.uploadedAt ?? new Date().toISOString(),
        document.storagePath ?? null,
        document.sourceType ?? "upload",
        document.status,
        document.statusLabel,
        document.summary,
        document.errorMessage ?? null,
        toPgWarningsJson(document.processingWarnings),
        document.parserName ?? null,
        document.processedAt ?? null,
      ],
    );
  });
}

export async function replaceDocumentChunksInPostgres(
  documentId: string,
  chunks: DocumentChunkRecord[],
) {
  if (!isDatabaseEnabled()) {
    return;
  }

  await withClient(async (client) => {
    await client.query("begin");

    try {
      await client.query(
        `
          delete from document_chunks
          where document_id = $1
        `,
        [documentId],
      );

      for (const chunk of chunks) {
        await client.query(
          `
            insert into document_chunks (
              id,
              document_id,
              chunk_index,
              page_number,
              section_title,
              chunk_text,
              char_count
            ) values ($1, $2, $3, $4, $5, $6, $7)
          `,
          [
            chunk.id,
            chunk.documentId,
            chunk.chunkIndex,
            chunk.pageNumber,
            chunk.sectionTitle,
            chunk.content,
            chunk.charCount,
          ],
        );
      }

      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    }
  });
}

export async function listDocumentChunksFromPostgres(documentId: string) {
  if (!isDatabaseEnabled()) {
    return [];
  }

  return withClient(async (client) => {
    const result = await client.query(
      `
        select *
        from document_chunks
        where document_id = $1
        order by chunk_index asc
      `,
      [documentId],
    );

    return result.rows.map((row) => mapChunkRow(row));
  });
}

export async function replaceEmbeddingsInPostgres(
  chunks: Array<{
    chunkId: string;
    embedding: EmbeddingVector;
  }>,
) {
  if (!isDatabaseEnabled() || chunks.length === 0) {
    return;
  }

  await withClient(async (client) => {
    await client.query("begin");

    try {
      await client.query(
        `
          delete from embeddings
          where document_chunk_id = any($1::uuid[])
        `,
        [chunks.map((item) => item.chunkId)],
      );

      for (const item of chunks) {
        await client.query(
          `
            insert into embeddings (
              id,
              document_chunk_id,
              model_name,
              vector
            ) values ($1, $2, $3, $4::vector)
          `,
          [
            randomUUID(),
            item.chunkId,
            item.embedding.model,
            `[${item.embedding.vector.join(",")}]`,
          ],
        );
      }

      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    }
  });
}

export type PostgresEvidenceMatch = {
  document: DocumentRecord;
  chunk: DocumentChunkRecord;
  similarity: number;
};

export async function searchDocumentChunksByEmbedding(
  embedding: number[],
  limit = 12,
) {
  if (!isDatabaseEnabled() || embedding.length === 0) {
    return [] as PostgresEvidenceMatch[];
  }

  return withClient(async (client) => {
    const result = await client.query(
      `
        select
          d.*,
          c.id as chunk_id,
          c.document_id as chunk_document_id,
          c.chunk_index,
          c.page_number,
          c.section_title,
          c.chunk_text,
          c.char_count,
          1 - (e.vector <=> $1::vector) as similarity
        from embeddings e
        inner join document_chunks c
          on c.id = e.document_chunk_id
        inner join documents d
          on d.id = c.document_id
        where d.status = 'ready'
        order by e.vector <=> $1::vector asc
        limit $2
      `,
      [`[${embedding.join(",")}]`, limit],
    );

    return result.rows.map((row) => ({
      document: mapDocumentRow(row),
      chunk: {
        id: String(row.chunk_id),
        documentId: String(row.chunk_document_id),
        chunkIndex:
          typeof row.chunk_index === "number"
            ? row.chunk_index
            : Number(row.chunk_index),
        pageNumber:
          typeof row.page_number === "number"
            ? row.page_number
            : row.page_number === null
              ? null
              : Number(row.page_number),
        sectionTitle:
          typeof row.section_title === "string" ? row.section_title : null,
        content: String(row.chunk_text),
        charCount:
          typeof row.char_count === "number"
            ? row.char_count
            : Number(row.char_count ?? 0),
      },
      similarity:
        typeof row.similarity === "number"
          ? row.similarity
          : Number(row.similarity ?? 0),
    }));
  });
}
