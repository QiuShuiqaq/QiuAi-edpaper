import { NextResponse } from "next/server";
import { rewriteWorkspaceSelection } from "@/services/workspace-writer";
import type {
  WorkspaceRewriteInstruction,
  WorkspaceRewriteRequest,
} from "@/types/domain";

export const runtime = "nodejs";

const allowedInstructions = new Set<WorkspaceRewriteInstruction>([
  "rewrite",
  "continue",
  "shorten",
  "expand",
  "academic-style",
]);

export async function POST(request: Request) {
  let payload: WorkspaceRewriteRequest;

  try {
    payload = (await request.json()) as WorkspaceRewriteRequest;
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "请求体必须是合法的 JSON。",
        },
      },
      { status: 400 },
    );
  }

  const topic = payload.topic?.trim();
  const selection = payload.selection?.trim();

  if (!topic || !selection || !allowedInstructions.has(payload.instruction)) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message:
            "执行 AI 写作操作前必须提供研究主题、操作指令和选中文本。",
        },
      },
      { status: 400 },
    );
  }

  if (!Array.isArray(payload.evidence) || payload.evidence.length === 0) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "改写生成内容前必须先提供证据。",
        },
      },
      { status: 400 },
    );
  }

  try {
    const result = await rewriteWorkspaceSelection(payload);
    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "AI 写作操作失败。";

    return NextResponse.json(
      {
        error: {
          code: "REWRITE_FAILED",
          message,
        },
      },
      { status: 400 },
    );
  }
}
