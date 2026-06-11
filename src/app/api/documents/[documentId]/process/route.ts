import { NextResponse } from "next/server";
import { enqueueDocumentProcessing } from "@/services/document-processing-queue";

export const runtime = "nodejs";

export async function POST(
  _request: Request,
  context: { params: Promise<{ documentId: string }> },
) {
  const { documentId } = await context.params;

  try {
    const result = await enqueueDocumentProcessing(documentId);
    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "知识库构建失败，请稍后再试。";

    return NextResponse.json(
      {
        error: {
          code: "PROCESS_FAILED",
          message,
        },
      },
      { status: 400 },
    );
  }
}
