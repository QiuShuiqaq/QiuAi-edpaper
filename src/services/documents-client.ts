import type {
  DocumentProcessResponse,
  DocumentUploadResponse,
  DocumentsListResponse,
  LibrarySearchResponse,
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

export async function listDocuments() {
  const response = await fetch("/api/documents", {
    cache: "no-store",
  });

  return readJsonOrThrow<DocumentsListResponse>(response);
}

export async function uploadDocuments(files: File[]) {
  const uploaded = [];

  for (const file of files) {
    const formData = new FormData();
    formData.set("file", file);

    const response = await fetch("/api/documents", {
      method: "POST",
      body: formData,
    });

    const payload = await readJsonOrThrow<DocumentUploadResponse>(response);
    uploaded.push(payload.document);
  }

  return uploaded;
}

export async function processDocument(documentId: string) {
  const response = await fetch(`/api/documents/${documentId}/process`, {
    method: "POST",
  });

  return readJsonOrThrow<DocumentProcessResponse>(response);
}

export async function searchLibrary(query: string) {
  const searchParams = new URLSearchParams({ q: query });
  const response = await fetch(`/api/library/search?${searchParams.toString()}`, {
    cache: "no-store",
  });

  return readJsonOrThrow<LibrarySearchResponse>(response);
}
