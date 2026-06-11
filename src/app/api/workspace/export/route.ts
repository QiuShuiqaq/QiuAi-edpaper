import {
  getExportFilename,
  getExportMimeType,
  exportWorkspaceDraft,
} from "@/services/workspace-export";
import type {
  WorkspaceExportFormat,
  WorkspaceExportRequest,
} from "@/types/domain";

export const runtime = "nodejs";

const allowedFormats = new Set<WorkspaceExportFormat>([
  "markdown",
  "docx",
  "pdf",
]);

export async function POST(request: Request) {
  let payload: WorkspaceExportRequest;

  try {
    payload = (await request.json()) as WorkspaceExportRequest;
  } catch {
    return Response.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "请求体必须是合法的 JSON。",
        },
      },
      { status: 400 },
    );
  }

  if (
    !payload.topic?.trim() ||
    !payload.draft?.title?.trim() ||
    !payload.draft?.text?.trim() ||
    !allowedFormats.has(payload.format)
  ) {
    return Response.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "导出前必须提供研究主题、导出格式和草稿内容。",
        },
      },
      { status: 400 },
    );
  }

  try {
    const buffer = await exportWorkspaceDraft(payload);
    const filename = getExportFilename(payload.draft.title, payload.format);

    return new Response(buffer, {
      status: 200,
      headers: {
        "Content-Type": getExportMimeType(payload.format),
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "导出失败。";

    return Response.json(
      {
        error: {
          code: "EXPORT_FAILED",
          message,
        },
      },
      { status: 400 },
    );
  }
}
