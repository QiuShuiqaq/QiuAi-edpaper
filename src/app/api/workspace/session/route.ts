import { NextResponse } from "next/server";
import {
  clearWorkspaceSession,
  readWorkspaceSession,
  writeWorkspaceSession,
} from "@/services/workspace-session-repository";
import type {
  WorkspaceSessionResponse,
  WorkspaceSessionSaveRequest,
} from "@/types/domain";

export const runtime = "nodejs";

export async function GET() {
  const session = await readWorkspaceSession();
  const response: WorkspaceSessionResponse = { session };

  return NextResponse.json(response);
}

export async function POST(request: Request) {
  let payload: WorkspaceSessionSaveRequest;

  try {
    payload = (await request.json()) as WorkspaceSessionSaveRequest;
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

  if (!payload.session?.projectId || !payload.session?.articleId) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "保存工作区前必须提供完整会话信息。",
        },
      },
      { status: 400 },
    );
  }

  const session = await writeWorkspaceSession(payload.session);

  return NextResponse.json({ session });
}

export async function DELETE() {
  await clearWorkspaceSession();
  return NextResponse.json({ ok: true });
}
