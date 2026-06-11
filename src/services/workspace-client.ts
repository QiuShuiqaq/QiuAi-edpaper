import type {
  OutlineGenerationRequest,
  OutlineGenerationResponse,
  SectionGenerationRequest,
  SectionGenerationResponse,
  WorkspaceExportRequest,
  WorkspaceRewriteRequest,
  WorkspaceRewriteResponse,
  WorkspaceSessionResponse,
  WorkspaceSessionSaveRequest,
} from "@/types/domain";

type ApiErrorResponse = {
  error?: {
    code?: string;
    message?: string;
  };
};

function isApiErrorResponse(value: unknown): value is ApiErrorResponse {
  return typeof value === "object" && value !== null && "error" in value;
}

async function readJsonOrThrow<T>(response: Response): Promise<T> {
  const payload = (await response.json()) as unknown;

  if (!response.ok) {
    const message =
      isApiErrorResponse(payload) && payload.error?.message
        ? payload.error.message
        : "请求失败。";
    throw new Error(message);
  }

  return payload as T;
}

export async function generateOutline(payload: OutlineGenerationRequest) {
  const response = await fetch("/api/workspace/outline", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  return readJsonOrThrow<OutlineGenerationResponse>(response);
}

export async function generateSection(payload: SectionGenerationRequest) {
  const response = await fetch("/api/workspace/section", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  return readJsonOrThrow<SectionGenerationResponse>(response);
}

export async function rewriteWorkspace(payload: WorkspaceRewriteRequest) {
  const response = await fetch("/api/workspace/rewrite", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  return readJsonOrThrow<WorkspaceRewriteResponse>(response);
}

export async function exportWorkspaceDraft(payload: WorkspaceExportRequest) {
  const response = await fetch("/api/workspace/export", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const payloadJson = (await response.json()) as unknown;
    const message =
      isApiErrorResponse(payloadJson) && payloadJson.error?.message
        ? payloadJson.error.message
        : "导出失败。";
    throw new Error(message);
  }

  const blob = await response.blob();
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const match = disposition.match(/filename="([^"]+)"/);

  return {
    blob,
    filename: match?.[1] ?? "workspace-draft",
  };
}

export async function getWorkspaceSession() {
  const response = await fetch("/api/workspace/session", {
    cache: "no-store",
  });

  return readJsonOrThrow<WorkspaceSessionResponse>(response);
}

export async function saveWorkspaceSession(payload: WorkspaceSessionSaveRequest) {
  const response = await fetch("/api/workspace/session", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  return readJsonOrThrow<WorkspaceSessionResponse>(response);
}

export async function clearWorkspaceSession() {
  const response = await fetch("/api/workspace/session", {
    method: "DELETE",
  });

  if (!response.ok) {
    const payloadJson = (await response.json()) as unknown;
    const message =
      isApiErrorResponse(payloadJson) && payloadJson.error?.message
        ? payloadJson.error.message
        : "请求失败。";
    throw new Error(message);
  }
}
