import type {
  OutlineSection,
  WorkspaceDraftSnapshot,
  WorkspaceProject,
  WorkspaceSessionState,
  WritingParagraph,
} from "@/types/domain";

type ResearchPlanItem = {
  title: string;
  description: string;
  tone: "ready" | "pending";
};

export function createInitialProject(topic = ""): WorkspaceProject {
  return {
    topic,
    abstract: topic
      ? "先明确研究计划，再基于真实证据生成大纲与章节内容，确保每一段文字都能追溯到原始文献。"
      : "",
  };
}

export function createEmptySession(): WorkspaceSessionState {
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

export function draftSnapshotToParagraphs(draft: WorkspaceDraftSnapshot | null) {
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

export function buildResearchPlan(
  topic: string,
  readyDocuments: number,
): ResearchPlanItem[] {
  const normalizedTopic = topic.trim() || "当前研究主题";

  return [
    {
      title: "界定研究问题",
      description: `围绕“${normalizedTopic}”明确研究边界、时间范围与核心术语，避免直接从整篇成稿开始。`,
      tone: "ready",
    },
    {
      title: "整理证据基础",
      description:
        readyDocuments > 0
          ? `当前已有 ${readyDocuments} 篇可引用文献，系统会优先从知识库检索证据。`
          : "先把 PDF 或 DOCX 放进知识库，只有完成解析的文献才会进入生成链路。",
      tone: readyDocuments > 0 ? "ready" : "pending",
    },
    {
      title: "形成可编辑大纲",
      description:
        "先生成结构，再由你修改章节目标。确认大纲之后，系统才会按章节逐步生成内容。",
      tone: "ready",
    },
  ];
}

export function getWorkflowStage(
  committedTopic: string,
  outline: OutlineSection[],
  paragraphs: WritingParagraph[],
) {
  if (!committedTopic) {
    return "topic" as const;
  }

  if (outline.length === 0) {
    return "plan" as const;
  }

  if (paragraphs.length === 0) {
    return "outline" as const;
  }

  return "writing" as const;
}
