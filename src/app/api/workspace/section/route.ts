import { NextResponse } from "next/server";
import { generateWorkspaceSection } from "@/services/workspace-writer";
import type { SectionGenerationRequest } from "@/types/domain";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let payload: SectionGenerationRequest;

  try {
    payload = (await request.json()) as SectionGenerationRequest;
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
  const section = payload.section;

  if (!topic || !section?.title?.trim()) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "生成草稿前必须提供研究主题和章节信息。",
        },
      },
      { status: 400 },
    );
  }

  try {
    const result = await generateWorkspaceSection(topic, section);
    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "章节生成失败。";

    return NextResponse.json(
      {
        error: {
          code: "SECTION_GENERATION_FAILED",
          message,
        },
      },
      { status: 400 },
    );
  }
}
