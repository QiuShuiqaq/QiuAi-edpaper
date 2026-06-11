"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import {
  FilePdfOutlined,
  InboxOutlined,
  SyncOutlined,
  UploadOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { Surface } from "@/components/ui/surface";
import {
  acceptedDocumentExtensions,
  formatBytes,
  formatDateTime,
} from "@/lib/document-utils";
import {
  listDocuments,
  processDocument,
  uploadDocuments,
} from "@/services/documents-client";
import type { DocumentRecord } from "@/types/domain";

const acceptedFileTypes = acceptedDocumentExtensions.join(",");
const defaultUploadLimitLabel = "100MB";

const ingestionPipeline = [
  {
    title: "进入队列",
    description:
      "系统会按顺序逐篇处理文档，避免多份大文件同时占满解析进程和内存。",
  },
  {
    title: "文本提取",
    description:
      "DOCX 走稳定的轻量解析链路，优先保证知识库先建起来，再进入引用与写作流程。",
  },
  {
    title: "PDF 降级",
    description:
      "PDF 仍可上传，但如果超时或无法稳定解析，系统会直接提示改传 DOCX，不再反复重试。",
  },
  {
    title: "知识库入库",
    description:
      "只有完成分块的文档才会进入检索与生成链路，保证后续内容都建立在真实证据之上。",
  },
];

function getProcessingFeedback(document: DocumentRecord, chunksCreated: number) {
  const partialRecovery =
    document.processingWarnings?.some((warning) => warning.includes("成功保留")) ??
    false;

  if (partialRecovery) {
    return `《${document.title}》已完成恢复解析，并生成 ${chunksCreated} 个切片。部分页面被跳过，其余可用内容已进入知识库。`;
  }

  if (document.processingWarnings?.length) {
    return `《${document.title}》已处理完成，并生成 ${chunksCreated} 个切片。建议在正式写作前抽样检查提取质量。`;
  }

  return `《${document.title}》已完成解析与分块，共生成 ${chunksCreated} 个切片。`;
}

export function UploadPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [isLoading, startLoadingTransition] = useTransition();
  const [isUploading, startUploadTransition] = useTransition();
  const [isProcessing, startProcessingTransition] = useTransition();
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    startLoadingTransition(async () => {
      try {
        const response = await listDocuments();
        setDocuments(response.documents);
      } catch (error) {
        setErrorMessage(
          error instanceof Error ? error.message : "读取文献列表失败。",
        );
      }
    });
  }, []);

  function openFilePicker() {
    fileInputRef.current?.click();
  }

  function mergeDocument(nextDocument: DocumentRecord) {
    setDocuments((current) =>
      current.map((document) =>
        document.id === nextDocument.id ? nextDocument : document,
      ),
    );
  }

  function handleFilesSelected(files: FileList | null) {
    if (!files || files.length === 0) {
      return;
    }

    setErrorMessage(null);
    setFeedbackMessage(null);

    startUploadTransition(async () => {
      try {
        const uploaded = await uploadDocuments(Array.from(files));
        setDocuments((current) => [...uploaded, ...current]);
        setFeedbackMessage(
          `已上传 ${uploaded.length} 篇文献，系统会按顺序开始构建知识库。`,
        );
      } catch (error) {
        setErrorMessage(
          error instanceof Error ? error.message : "上传失败，请稍后再试。",
        );
      } finally {
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
      }
    });
  }

  async function runDocumentProcessing(documentId: string) {
    const response = await processDocument(documentId);
    mergeDocument(response.document);

    if (response.document.status === "ready") {
      setFeedbackMessage(
        getProcessingFeedback(response.document, response.chunksCreated),
      );
      return;
    }

    setErrorMessage(
      response.document.errorMessage ?? "知识库构建失败，请稍后再试。",
    );
  }

  function handleProcessDocument(documentId: string) {
    setErrorMessage(null);
    setFeedbackMessage(null);

    startProcessingTransition(async () => {
      await runDocumentProcessing(documentId);
    });
  }

  function handleProcessAll() {
    const processableDocuments = documents.filter(
      (document) => document.status === "queued" || document.status === "failed",
    );

    if (processableDocuments.length === 0) {
      setFeedbackMessage("当前没有需要处理的文献。");
      return;
    }

    setErrorMessage(null);
    setFeedbackMessage(null);

    startProcessingTransition(async () => {
      for (const document of processableDocuments) {
        await runDocumentProcessing(document.id);
      }
    });
  }

  const hasDocuments = documents.length > 0;
  const processableCount = documents.filter(
    (document) => document.status === "queued" || document.status === "failed",
  ).length;

  return (
    <div className="space-y-8">
      <SectionHeading
        eyebrow="上传"
        title="先把文献放进系统，再开始写作。"
        description="当前最稳的知识库入口是 DOCX。PDF 仍可上传，但遇到超时或复杂版面时，系统会明确提示改传 DOCX。"
        action={
          <Button
            icon={<UploadOutlined />}
            onClick={openFilePicker}
            disabled={isUploading}
          >
            {isUploading ? "上传中..." : "上传文献"}
          </Button>
        }
      />

      <input
        ref={fileInputRef}
        type="file"
        accept={acceptedFileTypes}
        multiple
        className="hidden"
        onChange={(event) => handleFilesSelected(event.target.files)}
      />

      <Surface className="overflow-hidden p-0">
        <div className="grid gap-0 lg:grid-cols-[1.3fr_0.9fr]">
          <div className="border-b border-line p-8 lg:border-r lg:border-b-0">
            <div className="rounded-[28px] border border-dashed border-line-strong bg-surface-strong px-8 py-16 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-accent-soft text-accent">
                <InboxOutlined className="text-[24px]" />
              </div>
              <h2 className="mt-6 font-serif text-[32px] leading-tight text-ink">
                拖拽或选择 PDF / DOCX
              </h2>
              <p className="mx-auto mt-4 max-w-2xl text-lg leading-8 text-ink-soft">
                默认支持单文件 {defaultUploadLimitLabel} 以内的 PDF 与 DOCX。若你希望优先保证知识库构建成功率，建议直接上传 DOCX。
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
                <Button
                  icon={<UploadOutlined />}
                  onClick={openFilePicker}
                  disabled={isUploading || isProcessing}
                >
                  {isUploading ? "上传中..." : "选择文件"}
                </Button>
                <Button
                  variant="secondary"
                  icon={<SyncOutlined />}
                  onClick={handleProcessAll}
                  disabled={isUploading || isProcessing || processableCount === 0}
                >
                  {isProcessing ? "处理中..." : "开始构建知识库"}
                </Button>
              </div>

              {feedbackMessage ? (
                <p className="mt-6 text-base font-medium text-success">
                  {feedbackMessage}
                </p>
              ) : null}

              {errorMessage ? (
                <p className="mt-6 text-base font-medium text-[#8a4335]">
                  {errorMessage}
                </p>
              ) : null}
            </div>
          </div>

          <div className="p-8">
            <p className="text-base font-medium uppercase tracking-[0.18em] text-ink-faint">
              处理路径
            </p>
            <div className="mt-6 space-y-4">
              {ingestionPipeline.map((step, index) => (
                <div
                  key={step.title}
                  className="rounded-[24px] border border-line bg-surface-strong p-5"
                >
                  <div className="flex items-center gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-muted text-base font-semibold text-ink">
                      {index + 1}
                    </div>
                    <div>
                      <p className="text-xl font-semibold text-ink">{step.title}</p>
                      <p className="mt-2 text-base leading-7 text-ink-soft">
                        {step.description}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Surface>

      <Surface>
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-base font-medium uppercase tracking-[0.18em] text-ink-faint">
              最近文献
            </p>
            <h2 className="mt-4 font-serif text-[32px] leading-tight text-ink">
              已上传文献
            </h2>
          </div>
          <Button
            variant="secondary"
            icon={<SyncOutlined />}
            onClick={handleProcessAll}
            disabled={isUploading || isProcessing || processableCount === 0}
          >
            {isProcessing
              ? "知识库构建中..."
              : `批量处理${processableCount > 0 ? ` (${processableCount})` : ""}`}
          </Button>
        </div>

        {isLoading ? (
          <div className="mt-8 grid gap-4">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={`skeleton-${index}`}
                className="h-[116px] animate-pulse rounded-[24px] border border-line bg-surface-strong"
              />
            ))}
          </div>
        ) : null}

        {!isLoading && !hasDocuments ? (
          <div className="mt-8 rounded-[28px] border border-dashed border-line-strong bg-surface-strong px-8 py-14 text-center">
            <p className="font-serif text-[32px] leading-tight text-ink">
              还没有上传任何文献
            </p>
            <p className="mx-auto mt-4 max-w-2xl text-lg leading-8 text-ink-soft">
              先导入第一批 DOCX 或 PDF，系统才能为后续检索、引用和章节生成建立证据基础。
            </p>
            <div className="mt-8">
              <Button icon={<UploadOutlined />} onClick={openFilePicker}>
                上传第一篇文献
              </Button>
            </div>
          </div>
        ) : null}

        {!isLoading && hasDocuments ? (
          <div className="mt-8 grid gap-4">
            {documents.map((document) => (
              <div
                key={document.id}
                className="flex flex-col gap-5 rounded-[24px] border border-line bg-surface-strong p-5 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-muted text-ink">
                    <FilePdfOutlined className="text-[20px]" />
                  </div>
                  <div>
                    <p className="text-xl font-semibold text-ink">{document.title}</p>
                    <p className="mt-2 text-base text-ink-soft">
                      {document.originalFilename ?? "未记录原始文件名"}
                    </p>
                    <p className="mt-2 text-base text-ink-soft">
                      {formatBytes(document.sizeBytes)} / 上传于{" "}
                      {formatDateTime(document.uploadedAt)}
                    </p>
                    <p className="mt-2 text-base leading-7 text-ink-soft">
                      {document.summary}
                    </p>
                    {document.processingWarnings?.length ? (
                      <div className="mt-3 rounded-[20px] border border-[#e7d2b2] bg-[#fbf2e7] p-4 text-[#8a5a2b]">
                        <div className="flex items-center gap-2 text-base font-medium">
                          <WarningOutlined />
                          <span>处理提示</span>
                        </div>
                        <div className="mt-2 space-y-1 text-base leading-7">
                          {document.processingWarnings.map((warning) => (
                            <p key={warning}>{warning}</p>
                          ))}
                        </div>
                      </div>
                    ) : null}
                    {document.errorMessage ? (
                      <p className="mt-3 text-base font-medium text-[#8a4335]">
                        {document.errorMessage}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 text-base text-ink-soft">
                  <span className="rounded-full border border-line px-4 py-2">
                    {document.statusLabel}
                  </span>
                  <span className="rounded-full border border-line px-4 py-2">
                    {document.format?.toUpperCase() ?? "文档"}
                  </span>
                  <span className="rounded-full border border-line px-4 py-2">
                    {document.pageCount ?? "待解析"} 页
                  </span>
                  <span className="rounded-full border border-line px-4 py-2">
                    {document.chunkCount ?? "待分块"} 个切片
                  </span>
                  <Button
                    variant="secondary"
                    icon={<SyncOutlined />}
                    onClick={() => handleProcessDocument(document.id)}
                    disabled={
                      isUploading ||
                      isProcessing ||
                      !["queued", "failed"].includes(document.status)
                    }
                  >
                    {document.status === "failed" ? "重新处理" : "开始处理"}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </Surface>
    </div>
  );
}
