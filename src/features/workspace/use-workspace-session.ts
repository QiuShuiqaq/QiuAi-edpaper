"use client";

import { useEffect, useRef, useState, useTransition } from "react";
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
  SectionGenerationResponse,
  WorkspaceDraftSnapshot,
  WorkspaceExportFormat,
  WorkspaceRewriteInstruction,
  WorkspaceRewriteResponse,
  WorkspaceSessionState,
} from "@/types/domain";
import {
  createEmptySession,
  createInitialProject,
  draftSnapshotToParagraphs,
  getWorkflowStage,
} from "./workspace-session";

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

export function useWorkspaceSession(shouldResetSession: boolean) {
  const hasRestoredSession = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [session, setSession] = useState<WorkspaceSessionState>(createEmptySession);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [activeCitationLabel, setActiveCitationLabel] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSessionReady, setIsSessionReady] = useState(false);
  const [isLoadingDocuments, startLoadingDocumentsTransition] = useTransition();
  const [isUploading, startUploadTransition] = useTransition();
  const [isProcessing, startProcessingTransition] = useTransition();
  const [isGeneratingOutline, startOutlineTransition] = useTransition();
  const [isGeneratingSection, startSectionTransition] = useTransition();
  const [isExporting, startExportTransition] = useTransition();

  const selectedSection =
    session.outline.find((section) => section.id === session.selectedSectionId) ?? null;
  const readyDocuments = documents.filter((document) => document.status === "ready");
  const processableDocuments = documents.filter((document) =>
    ["queued", "failed"].includes(document.status),
  );
  const stage = getWorkflowStage(
    session.topicCommitted,
    session.outline,
    session.paragraphs,
  );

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
  }

  async function resetSession() {
    await clearWorkspaceSession();
    setSession(createEmptySession());
    setActiveCitationLabel(null);
    setFeedbackMessage(null);
    setErrorMessage(null);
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

    void (async () => {
      try {
        if (shouldResetSession) {
          await resetSession();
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
          error instanceof Error ? error.message : "恢复工作空间失败。",
        );
      } finally {
        setIsSessionReady(true);
      }
    })();
  }, [shouldResetSession]);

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

  function handleCommitTopic() {
    const trimmedTopic = session.topicDraft.trim();

    if (!trimmedTopic) {
      setErrorMessage("先输入一个研究主题，再开始后续流程。");
      return;
    }

    resetWritingFlow(trimmedTopic);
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
          `已上传 ${uploaded.length} 篇文献。系统会依次完成解析、分块与知识库构建。`,
        );
      } catch (error) {
        setErrorMessage(
          error instanceof Error ? error.message : "上传失败，请稍后再试。",
        );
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
    if (!session.topicCommitted) {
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
        const response = await generateOutline({ topic: session.topicCommitted });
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
      outline: session.outline.map((section) =>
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
          topic: session.topicCommitted,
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
      topic: session.topicCommitted,
      instruction,
      selection,
      evidence: session.evidence,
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
    const draftSnapshot = session.draftSnapshot;

    if (!draftSnapshot || !draftSnapshot.text.trim()) {
      setErrorMessage("先完成当前草稿，再执行导出。");
      return;
    }

    setErrorMessage(null);
    setFeedbackMessage(null);

    startExportTransition(async () => {
      try {
        const result = await exportWorkspaceDraft({
          topic: session.topicCommitted,
          format,
          draft: draftSnapshot,
          evidence: session.evidence,
        });
        triggerDownload(result.blob, result.filename);
        setFeedbackMessage(`当前草稿已导出为 ${format.toUpperCase()}。`);
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : "导出失败。");
      }
    });
  }

  function updateSelectedSection(field: "title" | "goal", value: string) {
    if (!session.selectedSectionId) {
      return;
    }

    updateSession({
      outline: session.outline.map((section) =>
        section.id === session.selectedSectionId
          ? {
              ...section,
              [field]: value,
            }
          : section,
      ),
    });
  }

  return {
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
    stage,
    updateSelectedSection,
    updateSession,
    setActiveCitationLabel,
    setErrorMessage,
    setFeedbackMessage,
    handleCommitTopic,
    handleDraftChange,
    handleExport,
    handleFilesSelected,
    handleGenerateOutline,
    handleGenerateSection,
    handleProcessAll,
    handleWorkspaceRewrite,
    resetSession,
    runDocumentProcessing,
  };
}
