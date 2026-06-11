"use client";

import { useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  BookOutlined,
  RightOutlined,
  SyncOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/ui/surface";
import { formatDateTime } from "@/lib/document-utils";
import { cn } from "@/lib/utils";
import { getRecentProjects } from "./recent-projects";
import { useWorkspaceSession } from "./use-workspace-session";
import { buildResearchPlan } from "./workspace-session";
import { KnowledgePanel, OverlayFrame, RealtimePanel } from "./workspace-panels";

const topicSuggestions = [
  "AI 教育应用",
  "Agent 技术",
  "多模态研究",
  "RAG 系统设计",
  "数字营销研究",
  "学术写作方法",
];

export function ResearchPage() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const shouldResetSession = searchParams.get("new") === "1";
  const activePanel = searchParams.get("panel");

  const {
    documents,
    errorMessage,
    feedbackMessage,
    isGeneratingOutline,
    isLoadingDocuments,
    isProcessing,
    isSessionReady,
    isUploading,
    processableDocuments,
    readyDocuments,
    selectedSection,
    session,
    updateSelectedSection,
    updateSession,
    handleCommitTopic,
    handleFilesSelected,
    handleGenerateOutline,
    handleProcessAll,
    runDocumentProcessing,
  } = useWorkspaceSession(shouldResetSession);

  const currentProjects = useMemo(
    () =>
      getRecentProjects(
        session.topicCommitted || undefined,
        session.updatedAt ? formatDateTime(session.updatedAt) : undefined,
      ),
    [session.topicCommitted, session.updatedAt],
  );

  const researchPlan = useMemo(
    () => buildResearchPlan(session.topicCommitted, readyDocuments.length),
    [readyDocuments.length, session.topicCommitted],
  );

  useEffect(() => {
    if (!shouldResetSession) {
      return;
    }

    router.replace(pathname, { scroll: false });
  }, [pathname, router, shouldResetSession]);

  function setPanelRoute(panel: "knowledge" | "realtime" | null) {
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

  function openFilePicker() {
    fileInputRef.current?.click();
  }

  if (!isSessionReady) {
    return (
      <div className="flex min-h-[calc(100vh-96px)] items-center justify-center">
        <div className="rounded-[32px] border border-line bg-surface px-8 py-10 text-center shadow-[var(--shadow)]">
          <SyncOutlined spin className="text-[20px] text-ink-soft" />
          <p className="mt-4 text-[18px] text-ink-soft">正在恢复研究空间...</p>
        </div>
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

      <div className="mx-auto max-w-[1120px]">
        {!session.topicCommitted ? (
          <div className="flex min-h-[calc(100vh-120px)] flex-col justify-center py-10">
            <div className="mx-auto w-full max-w-[860px] text-center">
              <h1 className="text-[56px] font-serif leading-[1.06] tracking-[-0.04em] text-ink">
                今天想研究什么？
              </h1>
              <p className="mt-5 text-[18px] text-ink-soft">先证据，后生成。</p>

              <div className="mt-10 rounded-[32px] border border-line bg-surface p-4 shadow-[var(--shadow)]">
                <textarea
                  value={session.topicDraft}
                  onChange={(event) =>
                    updateSession({ topicDraft: event.target.value })
                  }
                  rows={3}
                  className="w-full resize-none rounded-[24px] bg-surface-strong px-6 py-5 text-[24px] leading-9 text-ink outline-none"
                  placeholder="例如：人工智能在教育中的应用"
                />
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-3">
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
                  <Button onClick={handleCommitTopic}>开始研究</Button>
                </div>
              </div>
            </div>

            <div className="mt-16 grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
              <section>
                <h2 className="text-[32px] font-serif text-ink">继续最近工作</h2>
                <div className="mt-6 space-y-4">
                  {currentProjects.slice(0, 3).map((project) => (
                    <Link key={project.title} href={project.href}>
                      <Surface className="transition-transform hover:-translate-y-0.5">
                        <div className="flex items-center justify-between gap-4">
                          <div>
                            <p className="text-[24px] font-semibold text-ink">
                              {project.title}
                            </p>
                            <p className="mt-3 text-[16px] text-ink-soft">
                              最后编辑：{project.updatedAt}
                            </p>
                            <p className="mt-3 text-[18px] leading-8 text-ink-soft">
                              {project.description}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-2 text-[16px] text-ink-soft">
                            继续研究
                            <RightOutlined />
                          </span>
                        </div>
                      </Surface>
                    </Link>
                  ))}
                </div>
              </section>

              <section>
                <h2 className="text-[32px] font-serif text-ink">辅助入口</h2>
                <div className="mt-6 space-y-4">
                  <button
                    type="button"
                    onClick={() => setPanelRoute("knowledge")}
                    className="flex w-full items-center justify-between rounded-[28px] border border-line bg-surface px-5 py-5 text-left shadow-[var(--shadow)]"
                  >
                    <div className="flex items-center gap-3">
                      <BookOutlined className="text-[18px] text-ink-soft" />
                      <div>
                        <p className="text-[20px] font-semibold text-ink">知识库</p>
                        <p className="mt-2 text-[16px] text-ink-soft">
                          上传与管理文献
                        </p>
                      </div>
                    </div>
                    <RightOutlined className="text-[16px] text-ink-soft" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPanelRoute("realtime")}
                    className="flex w-full items-center justify-between rounded-[28px] border border-line bg-surface px-5 py-5 text-left shadow-[var(--shadow)]"
                  >
                    <div className="flex items-center gap-3">
                      <ThunderboltOutlined className="text-[18px] text-ink-soft" />
                      <div>
                        <p className="text-[20px] font-semibold text-ink">实时库</p>
                        <p className="mt-2 text-[16px] text-ink-soft">
                          学术检索扩展入口
                        </p>
                      </div>
                    </div>
                    <RightOutlined className="text-[16px] text-ink-soft" />
                  </button>
                </div>
              </section>
            </div>
          </div>
        ) : (
          <div className="py-10">
            <div className="mx-auto max-w-[860px]">
              <div className="space-y-8">
                <div className="flex justify-end">
                  <div className="max-w-[720px] rounded-[30px] bg-ink px-6 py-5 text-white shadow-[var(--shadow)]">
                    <p className="text-[16px] uppercase tracking-[0.12em] text-white/70">
                      研究主题
                    </p>
                    <p className="mt-3 text-[24px] leading-9">
                      {session.topicCommitted}
                    </p>
                  </div>
                </div>

                <Surface className="rounded-[36px] px-7 py-7">
                  <p className="text-[16px] uppercase tracking-[0.12em] text-ink-faint">
                    研究计划
                  </p>
                  <h2 className="mt-4 text-[40px] font-serif leading-tight text-ink">
                    先确定研究边界，再进入大纲与写作
                  </h2>
                  <div className="mt-8 space-y-4">
                    {researchPlan.map((item) => (
                      <div
                        key={item.title}
                        className={cn(
                          "rounded-[28px] border px-5 py-5",
                          item.tone === "ready"
                            ? "border-line bg-surface-strong"
                            : "border-[#e7d2b2] bg-[#fbf2e7]",
                        )}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div className="max-w-3xl">
                            <p className="text-[24px] font-semibold text-ink">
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

                  <div className="mt-8 flex flex-wrap gap-3">
                    <Button
                      onClick={handleGenerateOutline}
                      disabled={readyDocuments.length === 0 || isGeneratingOutline}
                    >
                      {isGeneratingOutline ? "生成中..." : "生成论文大纲"}
                    </Button>
                    <Button
                      variant="secondary"
                      icon={<BookOutlined />}
                      onClick={() => setPanelRoute("knowledge")}
                    >
                      管理文献
                    </Button>
                  </div>
                </Surface>

                {session.outline.length > 0 ? (
                  <Surface className="rounded-[36px] px-7 py-7">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-[16px] uppercase tracking-[0.12em] text-ink-faint">
                          大纲确认
                        </p>
                        <h2 className="mt-4 text-[40px] font-serif leading-tight text-ink">
                          结构先行，确认后进入写作空间
                        </h2>
                      </div>
                      <Link href="/writing">
                        <Button>进入写作空间</Button>
                      </Link>
                    </div>

                    <div className="mt-8 space-y-4">
                      {session.outline.map((section, index) => (
                        <button
                          key={section.id}
                          type="button"
                          onClick={() => updateSession({ selectedSectionId: section.id })}
                          className={cn(
                            "w-full rounded-[28px] border px-5 py-5 text-left",
                            session.selectedSectionId === section.id
                              ? "border-ink bg-ink text-white"
                              : "border-line bg-surface",
                          )}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-4">
                            <div className="max-w-3xl">
                              <p className="text-[16px] opacity-75">{`0${index + 1}`}</p>
                              <p className="mt-3 text-[24px] font-semibold">
                                {section.title}
                              </p>
                              <p className="mt-3 text-[18px] leading-8 opacity-80">
                                {section.goal}
                              </p>
                            </div>
                            <span className="rounded-full border border-current/20 px-4 py-2 text-[16px]">
                              {section.status === "Drafted" ? "已生成" : "待写作"}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>

                    {selectedSection ? (
                      <div className="mt-8 grid gap-4 lg:grid-cols-2">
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
                  </Surface>
                ) : null}
              </div>
            </div>
          </div>
        )}

        {feedbackMessage ? (
          <p className="pb-4 text-center text-[16px] font-medium text-success">
            {feedbackMessage}
          </p>
        ) : null}
        {errorMessage ? (
          <p className="pb-4 text-center text-[16px] font-medium text-[#8a4335]">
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
