"use client";

import type { ReactNode } from "react";
import {
  CloseOutlined,
  FilePdfOutlined,
  InboxOutlined,
  SyncOutlined,
  ThunderboltOutlined,
  UploadOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/ui/surface";
import { formatBytes, formatDateTime } from "@/lib/document-utils";
import { cn } from "@/lib/utils";
import type { DocumentRecord } from "@/types/domain";

export function getPageLabel(pageNumber: number | null) {
  return pageNumber !== null ? `第 ${pageNumber} 页` : "页码待补充";
}

function getDocumentTone(document: DocumentRecord) {
  if (document.status === "ready") {
    return "border-accent/20 bg-accent-soft/60";
  }

  if (document.status === "failed") {
    return "border-[#dcb9b1] bg-[#f9ece9]";
  }

  return "border-line bg-surface";
}

export function OverlayFrame({
  children,
  onClose,
  title,
}: {
  children: ReactNode;
  onClose: () => void;
  title: string;
}) {
  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-[#1f1b17]/18 backdrop-blur-sm" onClick={onClose} />
      <div className="flex h-full w-full max-w-[520px] flex-col border-l border-line bg-surface-strong shadow-[var(--shadow)]">
        <div className="flex items-center justify-between border-b border-line px-6 py-5">
          <div>
            <p className="text-[16px] uppercase tracking-[0.12em] text-ink-faint">
              辅助面板
            </p>
            <h2 className="mt-2 text-[32px] font-serif leading-tight text-ink">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-ink"
            aria-label="关闭面板"
          >
            <CloseOutlined className="text-[16px]" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">{children}</div>
      </div>
    </div>
  );
}

type KnowledgePanelProps = {
  documents: DocumentRecord[];
  readyDocuments: DocumentRecord[];
  processableDocuments: DocumentRecord[];
  isLoadingDocuments: boolean;
  isUploading: boolean;
  isProcessing: boolean;
  onOpenFilePicker: () => void;
  onProcessAll: () => void;
  onProcessDocument: (documentId: string) => void;
};

export function KnowledgePanel({
  documents,
  readyDocuments,
  processableDocuments,
  isLoadingDocuments,
  isUploading,
  isProcessing,
  onOpenFilePicker,
  onProcessAll,
  onProcessDocument,
}: KnowledgePanelProps) {
  return (
    <div className="space-y-6">
      <div className="rounded-[32px] border border-dashed border-line-strong bg-surface px-6 py-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft text-accent">
          <InboxOutlined className="text-[22px]" />
        </div>
        <h3 className="mt-6 text-[24px] font-semibold tracking-[-0.02em] text-ink">
          上传 PDF 或 DOCX
        </h3>
        <p className="mt-3 text-[18px] leading-8 text-ink-soft">
          文献会依次完成解析、分块与向量化。面对大文件、图像页和公式页时，系统会优先保留可恢复内容。
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button
            icon={<UploadOutlined />}
            onClick={onOpenFilePicker}
            disabled={isUploading || isProcessing}
          >
            {isUploading ? "上传中..." : "上传文献"}
          </Button>
          <Button
            variant="secondary"
            icon={<SyncOutlined />}
            onClick={onProcessAll}
            disabled={isUploading || isProcessing || processableDocuments.length === 0}
          >
            {isProcessing ? "构建中..." : "开始构建知识库"}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <span className="rounded-full border border-line bg-surface px-4 py-2 text-[16px] text-ink-soft">
          已上传 {documents.length} 篇
        </span>
        <span className="rounded-full border border-line bg-surface px-4 py-2 text-[16px] text-ink-soft">
          可引用 {readyDocuments.length} 篇
        </span>
        <span className="rounded-full border border-line bg-surface px-4 py-2 text-[16px] text-ink-soft">
          待处理 {processableDocuments.length} 篇
        </span>
      </div>

      {isLoadingDocuments ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={`document-skeleton-${index}`}
              className="h-[128px] animate-pulse rounded-[28px] border border-line bg-surface"
            />
          ))}
        </div>
      ) : documents.length > 0 ? (
        <div className="space-y-4">
          {documents.map((document) => (
            <div
              key={document.id}
              className={cn("rounded-[28px] border p-5", getDocumentTone(document))}
            >
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-strong text-ink">
                  <FilePdfOutlined className="text-[20px]" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <p className="text-[20px] font-semibold text-ink">
                      {document.title}
                    </p>
                    <span className="rounded-full border border-line bg-surface px-4 py-2 text-[16px] text-ink-soft">
                      {document.statusLabel}
                    </span>
                  </div>
                  <p className="mt-3 text-[16px] text-ink-soft">
                    {document.originalFilename ?? "原始文件名待补充"}
                  </p>
                  <p className="mt-2 text-[16px] text-ink-soft">
                    {formatBytes(document.sizeBytes)} · 上传于{" "}
                    {formatDateTime(document.uploadedAt)}
                  </p>
                  <p className="mt-3 text-[16px] leading-7 text-ink-soft">
                    {document.summary}
                  </p>
                  {document.processingWarnings?.length ? (
                    <div className="mt-4 rounded-[22px] border border-[#e7d2b2] bg-[#fbf2e7] p-4 text-[#8a5a2b]">
                      <div className="flex items-center gap-2 text-[16px] font-medium">
                        <WarningOutlined />
                        <span>解析恢复提示</span>
                      </div>
                      <div className="mt-2 space-y-1 text-[16px] leading-7">
                        {document.processingWarnings.map((warning) => (
                          <p key={warning}>{warning}</p>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                <span className="rounded-full border border-line bg-surface px-4 py-2 text-[16px] text-ink-soft">
                  {document.pageCount ?? "待解析"} 页
                </span>
                <span className="rounded-full border border-line bg-surface px-4 py-2 text-[16px] text-ink-soft">
                  {document.chunkCount ?? "待分块"} 个切片
                </span>
                <Button
                  variant="secondary"
                  icon={<SyncOutlined />}
                  onClick={() => onProcessDocument(document.id)}
                  disabled={
                    isUploading ||
                    isProcessing ||
                    !["queued", "failed"].includes(document.status)
                  }
                >
                  {document.status === "failed" ? "重试处理" : "开始处理"}
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-[28px] border border-dashed border-line-strong bg-surface px-6 py-8 text-center">
          <p className="text-[24px] font-semibold tracking-[-0.02em] text-ink">
            还没有文献
          </p>
          <p className="mt-3 text-[18px] leading-8 text-ink-soft">
            先把第一批论文放进来，后面的研究计划、大纲与章节生成才会建立在真实证据之上。
          </p>
        </div>
      )}
    </div>
  );
}

export function RealtimePanel() {
  return (
    <div className="space-y-6">
      <Surface>
        <p className="text-[16px] uppercase tracking-[0.12em] text-ink-faint">
          即将开放
        </p>
        <h3 className="mt-3 text-[32px] font-serif leading-tight text-ink">
          在本地证据不足时，再补充实时学术检索
        </h3>
        <p className="mt-4 text-[18px] leading-8 text-ink-soft">
          当前版本仍以你上传的知识库为主。未来会接入公开学术来源，在本地证据不足时，再把外部检索结果纳入引用优先链路。
        </p>
      </Surface>

      {["Arxiv", "OpenAlex", "Semantic Scholar", "Crossref", "PubMed"].map(
        (source) => (
          <div
            key={source}
            className="rounded-[28px] border border-line bg-surface px-5 py-5"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <ThunderboltOutlined className="text-[18px] text-accent" />
                <p className="text-[20px] font-semibold text-ink">{source}</p>
              </div>
              <span className="rounded-full border border-line bg-surface-strong px-4 py-2 text-[16px] text-ink-soft">
                预留中
              </span>
            </div>
          </div>
        ),
      )}
    </div>
  );
}
