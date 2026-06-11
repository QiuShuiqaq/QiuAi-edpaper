import "server-only";

import { randomUUID } from "node:crypto";
import {
  readDocumentChunks,
  writeDocumentChunks,
} from "@/services/document-artifact-repository";
import {
  findStoredDocument,
  getStoredDocumentAbsolutePath,
  updateStoredDocument,
} from "@/services/document-repository";
import { syncDocumentEmbeddings } from "@/services/document-embeddings";
import { getDocumentStatusLabel } from "@/lib/document-utils";
import {
  parseWithDoclingRecovery,
  type ParsedDocument,
} from "@/services/parsers/docling-parser";
import type { DocumentChunkRecord, DocumentRecord } from "@/types/domain";

function createChunkRecords(
  documentId: string,
  chunks: ParsedDocument["chunks"],
) {
  return chunks.map<DocumentChunkRecord>((chunk, index) => ({
    id: randomUUID(),
    documentId,
    chunkIndex: index,
    pageNumber: chunk.pageNumber,
    sectionTitle: chunk.sectionTitle,
    content: chunk.text,
    charCount: chunk.text.length,
  }));
}

function isPdfDocument(document: DocumentRecord) {
  return document.format === "pdf";
}

function getPdfFailureMessage(error: unknown) {
  const message = error instanceof Error ? error.message : "";

  if (message.includes("超时")) {
    return "当前 PDF 处理超时，系统暂不建议继续重试。请先将原文转换为 DOCX 后重新上传。";
  }

  return "当前 PDF 暂时不好处理，尤其是扫描版、图片页、公式页较多的文档。请优先转换为 DOCX 后重新上传。";
}

function getZeroChunkError(parsed: ParsedDocument, isPdf: boolean) {
  if (isPdf) {
    return "当前 PDF 未能提取到可用文本。请先将原文转换为 DOCX 后重新上传。";
  }

  const recoveryHint =
    parsed.parseMode === "ocr"
      ? "OCR 恢复后依然没有提取到可用文本。"
      : "主解析流程未能提取到可读取文本。";

  return `${recoveryHint} 请检查文件是否损坏，或文本层是否被限制提取。`;
}

function getProcessingSummary(parsed: ParsedDocument, chunkCount: number) {
  const partialRecovery =
    parsed.warnings?.some((warning) => warning.includes("成功保留")) ?? false;

  if (partialRecovery) {
    return `文档已完成分段恢复解析，并生成 ${chunkCount} 个切片。部分高负载页面已跳过，其余可用文本已保留入库。`;
  }

  if (parsed.parseMode === "ocr") {
    return `文档已通过 OCR 恢复并切分为 ${chunkCount} 个切片。建议在正式引用前抽样复核提取质量。`;
  }

  return "文档已完成解析与分块，可以进入检索、引用与写作流程。";
}

function getParserName(parsed: ParsedDocument) {
  return parsed.parseMode === "ocr"
    ? `${parsed.parserName}-ocr`
    : parsed.parserName;
}

export async function processStoredDocument(documentId: string) {
  const document = await findStoredDocument(documentId);

  if (!document) {
    throw new Error("未找到对应文档，无法开始处理。");
  }

  await updateStoredDocument(documentId, {
    status: "processing",
    statusLabel: getDocumentStatusLabel("processing"),
    summary: "正在解析文档，并准备可用于引用的证据切片。",
    errorMessage: null,
    processingWarnings: [],
  });

  try {
    const parsed = await parseWithDoclingRecovery(
      getStoredDocumentAbsolutePath(document),
    );
    const chunkRecords = createChunkRecords(documentId, parsed.chunks);

    if (chunkRecords.length === 0) {
      throw new Error(getZeroChunkError(parsed, isPdfDocument(document)));
    }

    await writeDocumentChunks(documentId, chunkRecords);

    const embeddingWarnings = await syncDocumentEmbeddings(chunkRecords);
    const warnings = [...(parsed.warnings ?? []), ...embeddingWarnings];

    const updated = await updateStoredDocument(documentId, {
      status: "ready",
      statusLabel: getDocumentStatusLabel("ready"),
      parserName: getParserName(parsed),
      pageCount: parsed.pageCount,
      chunkCount: chunkRecords.length,
      processedAt: new Date().toISOString(),
      summary: getProcessingSummary(parsed, chunkRecords.length),
      errorMessage: null,
      processingWarnings: warnings,
    });

    return {
      document: updated,
      chunksCreated: chunkRecords.length,
    };
  } catch (error) {
    const isPdf = isPdfDocument(document);
    const updated = await updateStoredDocument(documentId, {
      status: "failed",
      statusLabel: getDocumentStatusLabel("failed"),
      processedAt: new Date().toISOString(),
      summary: isPdf
        ? "当前 PDF 未能稳定完成解析。请优先转换为 DOCX 后重新上传。"
        : "知识库构建失败，请检查源文件质量或解析环境后重试。",
      errorMessage: isPdf
        ? getPdfFailureMessage(error)
        : error instanceof Error
          ? error.message
          : "知识库构建失败，请稍后再试。",
      processingWarnings: [],
    });

    return {
      document: updated,
      chunksCreated: (await readDocumentChunks(documentId)).length,
    };
  }
}
