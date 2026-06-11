import { NextResponse } from "next/server";
import { searchLibraryEvidence } from "@/services/library-search";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim() ?? "";

  if (!query) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "请输入主题、术语或研究问题后再检索。",
        },
      },
      { status: 400 },
    );
  }

  try {
    const results = await searchLibraryEvidence(query);

    return NextResponse.json({
      query,
      results,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "知识库检索失败。";

    return NextResponse.json(
      {
        error: {
          code: "SEARCH_FAILED",
          message,
        },
      },
      { status: 500 },
    );
  }
}
