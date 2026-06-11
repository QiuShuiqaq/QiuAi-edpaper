import { NextResponse } from "next/server";
import { generateWorkspaceOutline } from "@/services/workspace-writer";
import type { OutlineGenerationRequest } from "@/types/domain";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let payload: OutlineGenerationRequest;

  try {
    payload = (await request.json()) as OutlineGenerationRequest;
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

  if (!topic) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "生成大纲前必须提供研究主题。",
        },
      },
      { status: 400 },
    );
  }

  try {
    const result = await generateWorkspaceOutline(topic);
    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "大纲生成失败。";

    return NextResponse.json(
      {
        error: {
          code: "OUTLINE_GENERATION_FAILED",
          message,
        },
      },
      { status: 400 },
    );
  }
}
