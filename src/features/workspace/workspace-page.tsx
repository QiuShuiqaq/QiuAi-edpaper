"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  BookOutlined,
  CloseOutlined,
  EllipsisOutlined,
  ExportOutlined,
  FilePdfOutlined,
  InboxOutlined,
  LeftOutlined,
  RightOutlined,
  SearchOutlined,
  SyncOutlined,
  ThunderboltOutlined,
  UploadOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/ui/surface";
import {
  acceptedDocumentExtensions,
  formatBytes,
  formatDateTime,
} from "@/lib/document-utils";
import { cn } from "@/lib/utils";
import {
  listDocuments,
  processDocument,
  uploadDocuments,
} from "@/services/documents-client";
import {
  clearWorkspaceSession,
  exportWorkspaceDraft,
  generateOutline,
  generateSection,
  getWorkspaceSession,
  rewriteWorkspace,
  saveWorkspaceSession,
} from "@/services/workspace-client";
import type {
  DocumentRecord,
  OutlineSection,
  SectionGenerationResponse,
  WorkspaceDraftSnapshot,
  WorkspaceExportFormat,
  WorkspaceProject,
  WorkspaceRewriteInstruction,
  WorkspaceRewriteResponse,
  WorkspaceSessionState,
  WritingParagraph,
} from "@/types/domain";
import { WorkspaceEditor } from "./workspace-editor";

const acceptedFileTypes = acceptedDocumentExtensions.join(",");

const topicSuggestions = [
  "人工智能在教育中的应用",
  "多模态大模型研究进展",
  "Agent 技术发展趋势",
];

const stageItems = [
  { id: "topic", label: "输入主题" },
  { id: "plan", label: "研究计划" },
  { id: "outline", label: "确认大纲" },
  { id: "writing", label: "开始写作" },
] as const;

type WorkflowStage = "topic" | "plan" | "outline" | "writing";
type ShellPanel = "knowledge" | "realtime" | null;

function getWorkflowStage(
  committedTopic: string,
  outline: OutlineSection[],
  paragraphs: WritingParagraph[],
): WorkflowStage {
  if (!committedTopic) {
    return "topic";
  }

  if (outline.length === 0) {
    return "plan";
  }

  if (paragraphs.length === 0) {
    return "outline";
  }

  return "writing";
}

function getPageLabel(pageNumber: number | null) {
  return pageNumber !== null ? `第 ${pageNumber} 页` : "页码待补充";
}

function getSectionStatusLabel(status: string) {
  return status === "Drafted" ? "已生成" : "待写作";
}

function getSectionTone(section: OutlineSection, selectedSectionId: string | null) {
  if (section.id === selectedSectionId) {
    return "border-ink bg-ink text-white";
  }

  if (section.status === "Drafted") {
    return "border-line bg-surface text-ink";
  }

  return "border-line bg-surface-strong text-ink-soft";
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

function getProcessingFeedback(document: DocumentRecord, chunksCreated: number) {
  const partialRecovery =
    document.processingWarnings?.some((warning) => warning.includes("成功保留")) ?? false;

  if (partialRecovery) {
    return `《${document.title}》已完成分段恢复解析，并生成 ${chunksCreated} 个切片。部分高负载页面被跳过，但可用内容已经进入知识库。`;
  }

  if (document.processingWarnings?.length) {
    return `《${document.title}》已恢复处理并生成 ${chunksCreated} 个切片。建议在写作前抽样复核 OCR 提取质量。`;
  }

  return `《${document.title}》已完成解析与分块，共生成 ${chunksCreated} 个切片。`;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function draftSnapshotToParagraphs(draft: WorkspaceDraftSnapshot | null) {
  if (!draft?.text.trim()) {
    return [] as WritingParagraph[];
  }

  return draft.text
    .split(/\n\s*\n/)
    .map((item) => item.trim())
    .filter(Boolean)
    .map((content) => ({
      id: crypto.randomUUID(),
      content,
      citations: [],
    }));
}

function createInitialProject(topic = ""): WorkspaceProject {
  return {
    topic,
    abstract: topic
      ? "先明确研究计划，再基于真实证据生成大纲与章节内容，确保后续每一段文字都能追溯到原始文献。"
      : "",
  };
}

function createEmptySession(): WorkspaceSessionState {
  return {
    projectId: crypto.randomUUID(),
    articleId: crypto.randomUUID(),
    topicDraft: "",
    topicCommitted: "",
    project: createInitialProject(),
    outline: [],
    selectedSectionId: null,
    paragraphs: [],
    draftSnapshot: null,
    evidence: [],
    updatedAt: new Date().toISOString(),
  };
}

function StageRail({ stage }: { stage: WorkflowStage }) {
  const activeIndex = stageItems.findIndex((item) => item.id === stage);

  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      {stageItems.map((item, index) => (
        <div
          key={item.id}
          className={cn(
            "rounded-full px-4 py-2 text-[16px]",
            index === activeIndex
              ? "bg-ink text-white"
              : index < activeIndex
                ? "border border-line bg-surface text-ink"
                : "border border-line bg-surface-strong text-ink-soft",
          )}
        >
          {item.label}
        </div>
      ))}
    </div>
  );
}

function OverlayFrame({
  children,
  onClose,
  title,
}: {
  children: React.ReactNode;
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

export function WorkspacePage() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const hasRestoredSession = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [session, setSession] = useState<WorkspaceSessionState>(createEmptySession);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [activeCitationLabel, setActiveCitationLabel] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isKnowledgeCollapsed, setIsKnowledgeCollapsed] = useState(false);
  const [isEvidenceCollapsed, setIsEvidenceCollapsed] = useState(false);
  const [isSessionReady, setIsSessionReady] = useState(false);
  const [isLoadingDocuments, startLoadingDocumentsTransition] = useTransition();
  const [isUploading, startUploadTransition] = useTransition();
  const [isProcessing, startProcessingTransition] = useTransition();
  const [isGeneratingOutline, startOutlineTransition] = useTransition();
  const [isGeneratingSection, startSectionTransition] = useTransition();
  const [isExporting, startExportTransition] = useTransition();

  const {
    draftSnapshot,
    evidence,
    outline,
    paragraphs,
    project,
    selectedSectionId,
    topicCommitted,
    topicDraft,
  } = session;

  const selectedSection =
    outline.find((section) => section.id === selectedSectionId) ?? null;
  const readyDocuments = documents.filter((document) => document.status === "ready");
  const processableDocuments = documents.filter((document) =>
    ["queued", "failed"].includes(document.status),
  );
  const stage = getWorkflowStage(topicCommitted, outline, paragraphs);
  const routePanel = searchParams.get("panel");
  const activePanel: ShellPanel =
    routePanel === "knowledge" || routePanel === "realtime" ? routePanel : null;
  const shouldResetSession = searchParams.get("new") === "1";

  function setPanelRoute(panel: ShellPanel) {
    const params = new URLSearchParams(searchParams.toString());

    if (panel) {
      params.set("panel", panel);
    } else {
      params.delete("panel");
    }

    params.delete("new");
    const nextQuery = params.toString();
    router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname, {
      scroll: false,
    });
  }

  function updateSession(patch: Partial<WorkspaceSessionState>) {
    setSession((current) => ({
      ...current,
      ...patch,
      updatedAt: new Date().toISOString(),
    }));
  }

  function resetWritingFlow(nextTopic: string) {
    const nextSession = createEmptySession();
    setSession({
      ...nextSession,
      topicDraft: nextTopic,
      topicCommitted: nextTopic,
      project: createInitialProject(nextTopic),
      updatedAt: new Date().toISOString(),
    });
    setActiveCitationLabel(null);
    setFeedbackMessage(null);
    setErrorMessage(null);
    setIsEvidenceCollapsed(false);
  }

  useEffect(() => {
    startLoadingDocumentsTransition(async () => {
      try {
        const response = await listDocuments();
        setDocuments(response.documents);
      } catch (error) {
        setErrorMessage(
          error instanceof Error ? error.message : "读取文献状态失败。",
        );
      }
    });
  }, []);

  useEffect(() => {
    if (hasRestoredSession.current) {
      return;
    }

    hasRestoredSession.current = true;

    (async () => {
      try {
        if (shouldResetSession) {
          await clearWorkspaceSession();
          setSession(createEmptySession());
          setActiveCitationLabel(null);
          const params = new URLSearchParams(searchParams.toString());
          params.delete("new");
          const nextQuery = params.toString();
          router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname, {
            scroll: false,
          });
          setIsSessionReady(true);
          return;
        }

        const response = await getWorkspaceSession();
        if (response.session) {
          const restoredParagraphs =
            response.session.paragraphs.length > 0
              ? response.session.paragraphs
              : draftSnapshotToParagraphs(response.session.draftSnapshot);

          setSession({
            ...response.session,
            paragraphs: restoredParagraphs,
          });
          setActiveCitationLabel(response.session.evidence[0]?.label ?? null);
        }
      } catch (error) {
        setErrorMessage(
          error instanceof Error ? error.message : "恢复工作区失败。",
        );
      } finally {
        setIsSessionReady(true);
      }
    })();
  }, [pathname, router, searchParams, shouldResetSession]);

  useEffect(() => {
    if (!isSessionReady) {
      return;
    }

    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }

    saveTimerRef.current = setTimeout(() => {
      void saveWorkspaceSession({ session });
    }, 400);

    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, [isSessionReady, session]);

  function openFilePicker() {
    fileInputRef.current?.click();
  }

  function handleCommitTopic() {
    const trimmedTopic = topicDraft.trim();

    if (!trimmedTopic) {
      setErrorMessage("先输入一个研究主题，再开始后续流程。");
      return;
    }

    resetWritingFlow(trimmedTopic);
  }

  function mergeDocument(nextDocument: DocumentRecord) {
    setDocuments((current) => {
      const exists = current.some((document) => document.id === nextDocument.id);
      if (!exists) {
        return [nextDocument, ...current];
      }

      return current.map((document) =>
        document.id === nextDocument.id ? nextDocument : document,
      );
    });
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
          `已上传 ${uploaded.length} 篇文献。系统会按顺序完成解析、切片与知识库构建。`,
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
      response.document.errorMessage ?? "知识库构建失败，请检查解析环境后重试。",
    );
  }

  function handleProcessAll() {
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

  function handleGenerateOutline() {
    if (!topicCommitted) {
      setErrorMessage("先确认研究主题，再生成大纲。");
      return;
    }

    if (readyDocuments.length === 0) {
      setErrorMessage("至少准备一篇可引用文献后，才能进入大纲生成。");
      return;
    }

    setErrorMessage(null);
    setFeedbackMessage(null);

    startOutlineTransition(async () => {
      try {
        const response = await generateOutline({ topic: topicCommitted });
        updateSession({
          project: response.project,
          outline: response.outline,
          selectedSectionId: response.outline[0]?.id ?? null,
          paragraphs: [],
          draftSnapshot: null,
          evidence: response.evidence,
        });
        setActiveCitationLabel(response.evidence[0]?.label ?? null);
        setFeedbackMessage("大纲已生成。先调整章节，再决定从哪一节开始写。");
      } catch (error) {
        updateSession({
          outline: [],
          selectedSectionId: null,
          paragraphs: [],
          draftSnapshot: null,
          evidence: [],
        });
        setActiveCitationLabel(null);
        setErrorMessage(
          error instanceof Error ? error.message : "大纲生成失败。",
        );
      }
    });
  }

  function applySectionResponse(response: SectionGenerationResponse) {
    updateSession({
      outline: outline.map((section) =>
        section.id === response.section.id ? response.section : section,
      ),
      paragraphs: response.paragraphs,
      draftSnapshot: null,
      evidence: response.evidence,
    });
    setActiveCitationLabel(response.evidence[0]?.label ?? null);
    setFeedbackMessage(`《${response.section.title}》已生成，现在可以继续编辑。`);
  }

  function handleGenerateSection() {
    if (!selectedSection) {
      setErrorMessage("先选择一个章节，再开始写作。");
      return;
    }

    setErrorMessage(null);
    setFeedbackMessage(null);

    startSectionTransition(async () => {
      try {
        const response = await generateSection({
          topic: topicCommitted,
          section: selectedSection,
        });
        applySectionResponse(response);
      } catch (error) {
        setErrorMessage(
          error instanceof Error ? error.message : "章节生成失败。",
        );
      }
    });
  }

  async function handleWorkspaceRewrite(
    instruction: WorkspaceRewriteInstruction,
    selection: string,
  ): Promise<WorkspaceRewriteResponse> {
    const response = await rewriteWorkspace({
      topic: topicCommitted,
      instruction,
      selection,
      evidence,
    });

    updateSession({ evidence: response.evidence });
    setActiveCitationLabel(response.evidence[0]?.label ?? null);
    setFeedbackMessage("已根据当前证据完成选中内容处理。");
    return response;
  }

  function handleDraftChange(nextDraft: WorkspaceDraftSnapshot) {
    updateSession({ draftSnapshot: nextDraft });
  }

  function handleExport(format: WorkspaceExportFormat) {
    if (!draftSnapshot || !draftSnapshot.text.trim()) {
      setErrorMessage("先完成当前草稿，再执行导出。");
      return;
    }

    setErrorMessage(null);
    setFeedbackMessage(null);

    startExportTransition(async () => {
      try {
        const result = await exportWorkspaceDraft({
          topic: topicCommitted,
          format,
          draft: draftSnapshot,
          evidence,
        });
        triggerDownload(result.blob, result.filename);
        setFeedbackMessage(`当前草稿已导出为 ${format.toUpperCase()}。`);
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : "导出失败。");
      }
    });
  }

  function updateSelectedSection(field: "title" | "goal", value: string) {
    if (!selectedSectionId) {
      return;
    }

    updateSession({
      outline: outline.map((section) =>
        section.id === selectedSectionId
          ? {
              ...section,
              [field]: value,
            }
          : section,
      ),
    });
  }

  const researchPlan = [
    {
      title: "界定研究问题",
      description: topicCommitted
        ? `围绕“${topicCommitted}”明确研究边界、时间范围与核心术语，避免直接从整篇成稿开始。`
        : "先给出一个明确主题，让系统为后续研究建立边界。",
      tone: "ready",
    },
    {
      title: "整理证据基础",
      description:
        readyDocuments.length > 0
          ? `当前已有 ${readyDocuments.length} 篇可引用文献，系统会优先从知识库检索证据。`
          : "先把 PDF 或 DOCX 放进知识库，只有完成解析的文献才会进入生成链路。",
      tone: readyDocuments.length > 0 ? "ready" : "pending",
    },
    {
      title: "形成可编辑大纲",
      description:
        "先生成结构，再让你修改章节目标。确认大纲之后，系统才会按章节逐步生成内容。",
      tone: "ready",
    },
  ] as const;

  function renderKnowledgePanel() {
    return (
      <OverlayFrame title="知识库" onClose={() => setPanelRoute(null)}>
        <input
          ref={fileInputRef}
          type="file"
          accept={acceptedFileTypes}
          multiple
          className="hidden"
          onChange={(event) => handleFilesSelected(event.target.files)}
        />

        <div className="space-y-6">
          <div className="rounded-[32px] border border-dashed border-line-strong bg-surface px-6 py-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft text-accent">
              <InboxOutlined className="text-[22px]" />
            </div>
            <h3 className="mt-6 text-[24px] font-semibold tracking-[-0.02em] text-ink">
              上传 PDF 或 DOCX
            </h3>
            <p className="mt-3 text-[18px] leading-8 text-ink-soft">
              文献会进入串行处理队列，依次完成解析、分块与向量化。面对大文件、扫描页和公式页时，系统会优先保留可恢复内容。
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button
                icon={<UploadOutlined />}
                onClick={openFilePicker}
                disabled={isUploading || isProcessing}
              >
                {isUploading ? "上传中..." : "上传文献"}
              </Button>
              <Button
                variant="secondary"
                icon={<SyncOutlined />}
                onClick={handleProcessAll}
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
                      onClick={() => {
                        startProcessingTransition(async () => {
                          await runDocumentProcessing(document.id);
                        });
                      }}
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
      </OverlayFrame>
    );
  }

  function renderRealtimePanel() {
    return (
      <OverlayFrame title="实时库" onClose={() => setPanelRoute(null)}>
        <div className="space-y-6">
          <Surface>
            <p className="text-[16px] uppercase tracking-[0.12em] text-ink-faint">
              即将开放
            </p>
            <h3 className="mt-3 text-[32px] font-serif leading-tight text-ink">
              在知识库证据不足时，再补充实时学术检索
            </h3>
            <p className="mt-4 text-[18px] leading-8 text-ink-soft">
              当前版本仍以你上传的知识库为主。未来会接入公开学术源，在本地证据不足时，再把外部检索结果纳入 Citation First 链路。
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
      </OverlayFrame>
    );
  }

  if (!isSessionReady) {
    return (
      <div className="mx-auto flex min-h-[calc(100vh-96px)] max-w-[960px] items-center justify-center">
        <div className="rounded-[32px] border border-line bg-surface px-8 py-10 text-center shadow-[var(--shadow)]">
          <SyncOutlined spin className="text-[20px] text-ink-soft" />
          <p className="mt-4 text-[18px] text-ink-soft">正在恢复工作区...</p>
        </div>
      </div>
    );
  }

  if (stage === "writing") {
    return (
      <>
        <input
          ref={fileInputRef}
          type="file"
          accept={acceptedFileTypes}
          multiple
          className="hidden"
          onChange={(event) => handleFilesSelected(event.target.files)}
        />

        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[16px] uppercase tracking-[0.12em] text-ink-faint">
                写作模式
              </p>
              <h1 className="mt-3 text-[40px] font-serif leading-tight text-ink">
                {topicCommitted}
              </h1>
              <p className="mt-3 max-w-3xl text-[18px] leading-8 text-ink-soft">
                编辑器现在是主舞台。左侧保留知识库，右侧只展示当前章节可追溯的引用证据。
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
                          disabled={!draftSnapshot || isExporting}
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
                  ? "xl:grid-cols-[72px_minmax(0,1fr)_240px]"
                  : isEvidenceCollapsed
                    ? "xl:grid-cols-[240px_minmax(0,1fr)_72px]"
                    : "xl:grid-cols-[240px_minmax(0,1fr)_240px]",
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
                      只要文献尚未完成解析，它就不会进入当前章节的生成上下文。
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
                        className={cn("rounded-[22px] border p-4", getDocumentTone(document))}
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

                  <Button
                    variant="secondary"
                    icon={isGeneratingSection ? <SyncOutlined spin /> : undefined}
                    onClick={handleGenerateSection}
                    disabled={!selectedSection || isGeneratingSection}
                  >
                    重新生成本节
                  </Button>
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  {outline.map((section) => (
                    <button
                      key={section.id}
                      type="button"
                      onClick={() => updateSession({ selectedSectionId: section.id })}
                      className={cn(
                        "rounded-full px-4 py-2 text-[16px]",
                        section.id === selectedSectionId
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
                  title={`${topicCommitted} - ${selectedSection?.title ?? "草稿"}`}
                  paragraphs={paragraphs}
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
                      点击查看当前段落的原始证据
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
                  {evidence.length > 0 ? (
                    evidence.map((item) => (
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
                        <BookOutlined className="text-[22px] text-ink-soft" />
                        <p className="mt-4 text-[24px] font-semibold text-ink">
                          还没有引用
                        </p>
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
        </div>

        {activePanel === "knowledge" ? renderKnowledgePanel() : null}
        {activePanel === "realtime" ? renderRealtimePanel() : null}
      </>
    );
  }

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept={acceptedFileTypes}
        multiple
        className="hidden"
        onChange={(event) => handleFilesSelected(event.target.files)}
      />

      <div className="mx-auto flex min-h-[calc(100vh-96px)] max-w-[960px] flex-col justify-center py-8">
        <div className="space-y-8">
          <div className="space-y-5 text-center">
            <StageRail stage={stage} />
            <div>
              <p className="text-[16px] uppercase tracking-[0.12em] text-ink-faint">
                Academic Writing Workspace
              </p>
              <h1 className="mt-5 text-[56px] font-serif leading-[1.08] tracking-[-0.04em] text-ink">
                {stage === "topic" ? "今天想研究什么？" : topicCommitted}
              </h1>
              <p className="mx-auto mt-5 max-w-3xl text-[18px] leading-8 text-ink-soft">
                {stage === "topic"
                  ? "从研究主题开始。先准备证据，再生成大纲，最后进入逐章节写作。"
                  : project.abstract}
              </p>
            </div>
          </div>

          <Surface className="rounded-[40px] p-4 sm:p-5">
            {stage === "topic" ? (
              <div className="space-y-6">
                <label className="block">
                  <span className="sr-only">输入研究主题</span>
                  <textarea
                    value={topicDraft}
                    onChange={(event) => updateSession({ topicDraft: event.target.value })}
                    rows={4}
                    className="w-full resize-none rounded-[28px] bg-surface-strong px-6 py-6 text-[24px] leading-10 text-ink outline-none"
                    placeholder="例如：人工智能在教育中的应用"
                  />
                </label>

                <div className="flex flex-wrap justify-center gap-3">
                  {topicSuggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => updateSession({ topicDraft: suggestion })}
                      className="rounded-full border border-line bg-surface px-4 py-2 text-[16px] text-ink-soft hover:text-ink"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3">
                  <Button onClick={handleCommitTopic}>开始研究</Button>
                  <Button
                    variant="secondary"
                    icon={<BookOutlined />}
                    onClick={() => setPanelRoute("knowledge")}
                  >
                    打开知识库
                  </Button>
                  <Button
                    variant="secondary"
                    icon={<ThunderboltOutlined />}
                    onClick={() => setPanelRoute("realtime")}
                  >
                    查看实时库
                  </Button>
                </div>
              </div>
            ) : null}

            {stage === "plan" ? (
              <div className="space-y-8">
                <div className="grid gap-4">
                  {researchPlan.map((item) => (
                    <div
                      key={item.title}
                      className={cn(
                        "rounded-[28px] border p-5",
                        item.tone === "ready"
                          ? "border-line bg-surface-strong"
                          : "border-[#e7d2b2] bg-[#fbf2e7]",
                      )}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-[24px] font-semibold tracking-[-0.02em] text-ink">
                            {item.title}
                          </p>
                          <p className="mt-3 text-[18px] leading-8 text-ink-soft">
                            {item.description}
                          </p>
                        </div>
                        <span className="rounded-full border border-line bg-surface px-4 py-2 text-[16px] text-ink-soft">
                          {item.tone === "ready" ? "已准备" : "需要补充"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3">
                  <Button
                    icon={isGeneratingOutline ? <SyncOutlined spin /> : undefined}
                    onClick={handleGenerateOutline}
                    disabled={readyDocuments.length === 0 || isGeneratingOutline}
                  >
                    {isGeneratingOutline ? "生成中..." : "生成论文大纲"}
                  </Button>
                  <Button
                    variant="secondary"
                    icon={<UploadOutlined />}
                    onClick={() => setPanelRoute("knowledge")}
                  >
                    管理文献
                  </Button>
                </div>
              </div>
            ) : null}

            {stage === "outline" ? (
              <div className="space-y-8">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="max-w-3xl">
                    <p className="text-[16px] uppercase tracking-[0.12em] text-ink-faint">
                      大纲优先
                    </p>
                    <h2 className="mt-3 text-[32px] font-serif leading-tight text-ink">
                      先调整结构，再决定从哪一节开始写
                    </h2>
                    <p className="mt-3 text-[18px] leading-8 text-ink-soft">
                      这里先只做结构决策，不提前展示引用面板和导出选项。
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    icon={isGeneratingOutline ? <SyncOutlined spin /> : undefined}
                    onClick={handleGenerateOutline}
                    disabled={isGeneratingOutline || isGeneratingSection}
                  >
                    重新生成大纲
                  </Button>
                </div>

                <div className="grid gap-4">
                  {outline.map((section, index) => (
                    <button
                      key={section.id}
                      type="button"
                      onClick={() => updateSession({ selectedSectionId: section.id })}
                      className={cn(
                        "rounded-[28px] border p-5 text-left",
                        getSectionTone(section, selectedSectionId),
                      )}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-[16px] opacity-80">{`0${index + 1}`}</p>
                          <p className="mt-3 text-[24px] font-semibold tracking-[-0.02em]">
                            {section.title}
                          </p>
                          <p className="mt-3 text-[18px] leading-8 opacity-80">
                            {section.goal}
                          </p>
                        </div>
                        <span className="rounded-full border border-current/20 px-4 py-2 text-[16px]">
                          {getSectionStatusLabel(section.status)}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>

                {selectedSection ? (
                  <div className="grid gap-4 lg:grid-cols-2">
                    <label className="block">
                      <span className="text-[16px] uppercase tracking-[0.12em] text-ink-faint">
                        章节标题
                      </span>
                      <input
                        value={selectedSection.title}
                        onChange={(event) =>
                          updateSelectedSection("title", event.target.value)
                        }
                        className="mt-3 w-full rounded-[24px] border border-line bg-surface px-5 py-4 text-[18px] text-ink outline-none focus:border-line-strong"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[16px] uppercase tracking-[0.12em] text-ink-faint">
                        写作目标
                      </span>
                      <textarea
                        value={selectedSection.goal}
                        onChange={(event) =>
                          updateSelectedSection("goal", event.target.value)
                        }
                        rows={4}
                        className="mt-3 w-full resize-none rounded-[24px] border border-line bg-surface px-5 py-4 text-[18px] leading-8 text-ink outline-none focus:border-line-strong"
                      />
                    </label>
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center justify-center gap-3">
                  <Button
                    icon={isGeneratingSection ? <SyncOutlined spin /> : undefined}
                    onClick={handleGenerateSection}
                    disabled={!selectedSection || isGeneratingSection}
                  >
                    {isGeneratingSection ? "生成中..." : "开始生成当前章节"}
                  </Button>
                  <Button
                    variant="secondary"
                    icon={<BookOutlined />}
                    onClick={() => setPanelRoute("knowledge")}
                  >
                    查看知识库
                  </Button>
                </div>
              </div>
            ) : null}
          </Surface>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setPanelRoute("knowledge")}
              className="inline-flex items-center gap-3 rounded-full border border-line bg-surface px-4 py-2 text-[16px] text-ink-soft hover:text-ink"
            >
              <BookOutlined className="text-[16px]" />
              <span>知识库</span>
            </button>
            <button
              type="button"
              onClick={() => setPanelRoute("realtime")}
              className="inline-flex items-center gap-3 rounded-full border border-line bg-surface px-4 py-2 text-[16px] text-ink-soft hover:text-ink"
            >
              <SearchOutlined className="text-[16px]" />
              <span>实时库</span>
            </button>
            <span className="rounded-full border border-line bg-surface px-4 py-2 text-[16px] text-ink-soft">
              已上传 {documents.length} 篇文献
            </span>
            <span className="rounded-full border border-line bg-surface px-4 py-2 text-[16px] text-ink-soft">
              可引用 {readyDocuments.length} 篇
            </span>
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
      </div>

      {activePanel === "knowledge" ? renderKnowledgePanel() : null}
      {activePanel === "realtime" ? renderRealtimePanel() : null}
    </>
  );
}
