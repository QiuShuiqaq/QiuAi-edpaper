"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  BookOutlined,
  EllipsisOutlined,
  ExportOutlined,
  LeftOutlined,
  RightOutlined,
  SyncOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/ui/surface";
import { cn } from "@/lib/utils";
import type { WorkspaceExportFormat } from "@/types/domain";
import { useWorkspaceSession } from "./use-workspace-session";
import { WorkspaceEditor } from "./workspace-editor";
import {
  getPageLabel,
  KnowledgePanel,
  OverlayFrame,
  RealtimePanel,
} from "./workspace-panels";

export function WritingPage() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isKnowledgeCollapsed, setIsKnowledgeCollapsed] = useState(false);
  const [isEvidenceCollapsed, setIsEvidenceCollapsed] = useState(false);

  const activePanel = searchParams.get("panel");

  const {
    activeCitationLabel,
    documents,
    errorMessage,
    feedbackMessage,
    isExporting,
    isGeneratingOutline,
    isGeneratingSection,
    isLoadingDocuments,
    isProcessing,
    isSessionReady,
    isUploading,
    processableDocuments,
    readyDocuments,
    selectedSection,
    session,
    setActiveCitationLabel,
    handleDraftChange,
    handleExport,
    handleFilesSelected,
    handleGenerateSection,
    handleProcessAll,
    handleWorkspaceRewrite,
    runDocumentProcessing,
    updateSession,
  } = useWorkspaceSession(false);

  function setPanelRoute(panel: "knowledge" | "realtime" | null) {
    const params = new URLSearchParams(searchParams.toString());

    if (panel) {
      params.set("panel", panel);
    } else {
      params.delete("panel");
    }

    const nextQuery = params.toString();
    router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname, {
      scroll: false,
    });
  }

  function openFilePicker() {
    fileInputRef.current?.click();
  }

  if (!isSessionReady) {
    return (
      <div className="flex min-h-[calc(100vh-96px)] items-center justify-center">
        <div className="rounded-[32px] border border-line bg-surface px-8 py-10 text-center shadow-[var(--shadow)]">
          <SyncOutlined spin className="text-[20px] text-ink-soft" />
          <p className="mt-4 text-[18px] text-ink-soft">正在恢复写作空间...</p>
        </div>
      </div>
    );
  }

  if (!session.topicCommitted || session.outline.length === 0) {
    return (
      <div className="mx-auto flex min-h-[calc(100vh-120px)] max-w-[860px] flex-col justify-center text-center">
        <p className="text-[16px] uppercase tracking-[0.12em] text-ink-faint">
          Writing Workspace
        </p>
        <h1 className="mt-5 text-[56px] font-serif leading-[1.08] tracking-[-0.04em] text-ink">
          先完成研究，再进入正式写作
        </h1>
        <p className="mx-auto mt-5 max-w-3xl text-[18px] leading-8 text-ink-soft">
          在研究对话中确认主题并生成大纲后，这里才会变成真正的论文编辑空间。
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href="/">
            <Button>回到研究入口</Button>
          </Link>
          <Button variant="secondary" onClick={() => setPanelRoute("knowledge")}>
            打开知识库
          </Button>
        </div>

        {activePanel === "knowledge" ? (
          <OverlayFrame title="知识库" onClose={() => setPanelRoute(null)}>
            <KnowledgePanel
              documents={documents}
              readyDocuments={readyDocuments}
              processableDocuments={processableDocuments}
              isLoadingDocuments={isLoadingDocuments}
              isUploading={isUploading}
              isProcessing={isProcessing}
              onOpenFilePicker={openFilePicker}
              onProcessAll={handleProcessAll}
              onProcessDocument={(documentId) => {
                void runDocumentProcessing(documentId);
              }}
            />
          </OverlayFrame>
        ) : null}
      </div>
    );
  }

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx"
        multiple
        className="hidden"
        onChange={(event) => handleFilesSelected(event.target.files)}
      />

      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[16px] uppercase tracking-[0.12em] text-ink-faint">
              Writing Workspace
            </p>
            <h1 className="mt-3 text-[40px] font-serif leading-tight text-ink">
              {session.topicCommitted}
            </h1>
            <p className="mt-3 max-w-3xl text-[18px] leading-8 text-ink-soft">
              编辑器是当前唯一焦点。左侧是知识库，右侧是可追溯引用，导出放在二级入口里。
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPanelRoute("knowledge")}
              className="inline-flex items-center gap-3 rounded-full border border-line bg-surface px-4 py-3 text-[16px] text-ink-soft hover:text-ink"
            >
              <BookOutlined className="text-[16px]" />
              <span>知识库</span>
            </button>

            <details className="group relative">
              <summary className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border border-line bg-surface-strong text-ink list-none hover:border-line-strong">
                <EllipsisOutlined className="text-[18px]" />
              </summary>
              <div className="absolute right-0 top-[56px] z-20 w-[220px] rounded-[24px] border border-line bg-surface-strong p-3 shadow-[var(--shadow)]">
                <div className="space-y-1">
                  {(["markdown", "docx", "pdf"] as WorkspaceExportFormat[]).map(
                    (format) => (
                      <button
                        key={format}
                        type="button"
                        className="flex w-full items-center gap-3 rounded-[18px] px-4 py-3 text-left text-[16px] text-ink-soft hover:bg-surface hover:text-ink"
                        onClick={() => handleExport(format)}
                        disabled={!session.draftSnapshot || isExporting}
                      >
                        <ExportOutlined className="text-[16px]" />
                        <span>导出 {format.toUpperCase()}</span>
                      </button>
                    ),
                  )}
                </div>
              </div>
            </details>
          </div>
        </div>

        <div
          className={cn(
            "grid gap-6",
            isKnowledgeCollapsed && isEvidenceCollapsed
              ? "xl:grid-cols-[72px_minmax(0,1fr)_72px]"
              : isKnowledgeCollapsed
                ? "xl:grid-cols-[72px_minmax(0,1fr)_260px]"
                : isEvidenceCollapsed
                  ? "xl:grid-cols-[260px_minmax(0,1fr)_72px]"
                  : "xl:grid-cols-[260px_minmax(0,1fr)_260px]",
          )}
        >
          <Surface
            className={cn(
              "overflow-hidden p-0 xl:sticky xl:top-8 xl:h-[calc(100vh-64px)]",
              isKnowledgeCollapsed && "xl:w-[72px]",
            )}
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-4">
              {!isKnowledgeCollapsed ? (
                <div>
                  <p className="text-[18px] font-semibold text-ink">知识库</p>
                  <p className="mt-1 text-[16px] text-ink-soft">
                    当前写作可用的本地证据
                  </p>
                </div>
              ) : null}
              <button
                type="button"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink"
                onClick={() => setIsKnowledgeCollapsed((value) => !value)}
                aria-label={isKnowledgeCollapsed ? "展开知识库" : "收起知识库"}
              >
                {isKnowledgeCollapsed ? <RightOutlined /> : <LeftOutlined />}
              </button>
            </div>

            {!isKnowledgeCollapsed ? (
              <div className="space-y-4 p-4">
                <div className="rounded-[24px] bg-surface-muted p-4">
                  <p className="text-[16px] text-ink-soft">
                    已就绪 {readyDocuments.length} 篇文献
                  </p>
                  <p className="mt-2 text-[18px] leading-7 text-ink">
                    只有完成解析的文献才会进入当前章节的生成上下文。
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <Button
                      variant="secondary"
                      icon={<UploadOutlined />}
                      onClick={openFilePicker}
                    >
                      上传文献
                    </Button>
                    <Button
                      variant="secondary"
                      icon={<SyncOutlined />}
                      onClick={handleProcessAll}
                      disabled={isUploading || isProcessing || processableDocuments.length === 0}
                    >
                      {isProcessing ? "处理中..." : "更新知识库"}
                    </Button>
                  </div>
                </div>

                <div className="space-y-3">
                  {documents.slice(0, 5).map((document) => (
                    <div
                      key={document.id}
                      className="rounded-[22px] border border-line bg-surface p-4"
                    >
                      <p className="line-clamp-2 text-[16px] font-medium text-ink">
                        {document.title}
                      </p>
                      <p className="mt-2 text-[16px] text-ink-soft">
                        {document.statusLabel}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex h-[calc(100%-73px)] items-center justify-center p-3 [writing-mode:vertical-rl]">
                <span className="text-[16px] text-ink-soft">知识库</span>
              </div>
            )}
          </Surface>

          <div className="min-w-0 space-y-6">
            <Surface>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="max-w-3xl">
                  <p className="text-[16px] uppercase tracking-[0.12em] text-ink-faint">
                    当前章节
                  </p>
                  <h2 className="mt-3 text-[32px] font-serif leading-tight text-ink">
                    {selectedSection?.title ?? "当前草稿"}
                  </h2>
                  <p className="mt-3 text-[18px] leading-8 text-ink-soft">
                    {selectedSection?.goal ??
                      "围绕当前章节目标展开写作，并始终保持内容与检索证据一致。"}
                  </p>
                </div>

                <div className="flex gap-3">
                  <Link href="/">
                    <Button variant="secondary">返回研究</Button>
                  </Link>
                  <Button
                    variant="secondary"
                    icon={isGeneratingSection ? <SyncOutlined spin /> : undefined}
                    onClick={handleGenerateSection}
                    disabled={!selectedSection || isGeneratingSection}
                  >
                    生成本节
                  </Button>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                {session.outline.map((section) => (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => updateSession({ selectedSectionId: section.id })}
                    className={cn(
                      "rounded-full px-4 py-2 text-[16px]",
                      section.id === session.selectedSectionId
                        ? "bg-ink text-white"
                        : "border border-line bg-surface text-ink-soft",
                    )}
                  >
                    {section.title}
                  </button>
                ))}
              </div>
            </Surface>

            <Surface className="p-5 sm:p-6">
              <WorkspaceEditor
                title={`${session.topicCommitted} - ${selectedSection?.title ?? "草稿"}`}
                paragraphs={session.paragraphs}
                disabled={isGeneratingOutline || isGeneratingSection}
                onApplyAction={handleWorkspaceRewrite}
                onContentChange={handleDraftChange}
              />
            </Surface>
          </div>

          <Surface
            tone="strong"
            className={cn(
              "overflow-hidden p-0 xl:sticky xl:top-8 xl:h-[calc(100vh-64px)]",
              isEvidenceCollapsed && "xl:w-[72px]",
            )}
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-4">
              {!isEvidenceCollapsed ? (
                <div>
                  <p className="text-[18px] font-semibold text-ink">引用来源</p>
                  <p className="mt-1 text-[16px] text-ink-soft">
                    点击查看当前内容的原始证据
                  </p>
                </div>
              ) : null}
              <button
                type="button"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink"
                onClick={() => setIsEvidenceCollapsed((value) => !value)}
                aria-label={isEvidenceCollapsed ? "展开引用面板" : "收起引用面板"}
              >
                {isEvidenceCollapsed ? <LeftOutlined /> : <RightOutlined />}
              </button>
            </div>

            {!isEvidenceCollapsed ? (
              <div className="space-y-4 p-4">
                {session.evidence.length > 0 ? (
                  session.evidence.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveCitationLabel(item.label)}
                      className={cn(
                        "w-full rounded-[24px] border p-4 text-left",
                        activeCitationLabel === item.label
                          ? "border-accent/20 bg-accent-soft/70"
                          : "border-line bg-surface",
                      )}
                    >
                      <div className="flex flex-wrap gap-2">
                        <span className="rounded-full bg-surface-strong px-3 py-1 text-[14px] font-medium text-ink">
                          {item.label}
                        </span>
                        <span className="rounded-full border border-line px-3 py-1 text-[14px] text-ink-soft">
                          {getPageLabel(item.pageNumber)}
                        </span>
                      </div>
                      <p className="mt-4 text-[18px] font-semibold text-ink">
                        {item.documentTitle}
                      </p>
                      <p className="mt-2 text-[16px] text-ink-soft">
                        {item.sectionTitle}
                      </p>
                      <p className="mt-4 text-[16px] leading-7 text-ink">
                        {item.excerpt}
                      </p>
                    </button>
                  ))
                ) : (
                  <div className="flex min-h-[320px] items-center justify-center rounded-[24px] border border-dashed border-line-strong bg-surface px-6 text-center">
                    <div>
                      <p className="text-[24px] font-semibold text-ink">还没有引用</p>
                      <p className="mt-3 text-[16px] leading-7 text-ink-soft">
                        生成章节后，这里会展示当前内容能够追溯到的原始文献片段。
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex h-[calc(100%-73px)] items-center justify-center p-3 [writing-mode:vertical-rl]">
                <span className="text-[16px] text-ink-soft">引用</span>
              </div>
            )}
          </Surface>
        </div>

        {feedbackMessage ? (
          <p className="text-center text-[16px] font-medium text-success">
            {feedbackMessage}
          </p>
        ) : null}
        {errorMessage ? (
          <p className="text-center text-[16px] font-medium text-[#8a4335]">
            {errorMessage}
          </p>
        ) : null}
      </div>

      {activePanel === "knowledge" ? (
        <OverlayFrame title="知识库" onClose={() => setPanelRoute(null)}>
          <KnowledgePanel
            documents={documents}
            readyDocuments={readyDocuments}
            processableDocuments={processableDocuments}
            isLoadingDocuments={isLoadingDocuments}
            isUploading={isUploading}
            isProcessing={isProcessing}
            onOpenFilePicker={openFilePicker}
            onProcessAll={handleProcessAll}
            onProcessDocument={(documentId) => {
              void runDocumentProcessing(documentId);
            }}
          />
        </OverlayFrame>
      ) : null}

      {activePanel === "realtime" ? (
        <OverlayFrame title="实时库" onClose={() => setPanelRoute(null)}>
          <RealtimePanel />
        </OverlayFrame>
      ) : null}
    </>
  );
}
