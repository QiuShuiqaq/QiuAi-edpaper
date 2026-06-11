import "server-only";

import { getDocumentStatusLabel } from "@/lib/document-utils";
import { processStoredDocument } from "@/services/document-ingestion";
import { updateStoredDocument } from "@/services/document-repository";

type DocumentProcessResult = Awaited<ReturnType<typeof processStoredDocument>>;

let queueTail: Promise<void> = Promise.resolve();
let activeDocumentId: string | null = null;
const inflightJobs = new Map<string, Promise<DocumentProcessResult>>();
const pendingDocumentIds: string[] = [];

function removePendingDocument(documentId: string) {
  const index = pendingDocumentIds.indexOf(documentId);

  if (index !== -1) {
    pendingDocumentIds.splice(index, 1);
  }
}

async function markDocumentQueued(documentId: string) {
  const queuedAhead =
    pendingDocumentIds.filter((queuedId) => queuedId !== documentId).length +
    (activeDocumentId ? 1 : 0);

  await updateStoredDocument(documentId, {
    status: "queued",
    statusLabel: getDocumentStatusLabel("queued"),
    summary:
      queuedAhead > 0
        ? `文档已进入处理队列，前方还有 ${queuedAhead} 篇文档等待解析。系统会按顺序逐篇构建知识库。`
        : "文档已进入处理队列，即将开始解析与知识库构建。",
    errorMessage: null,
  });
}

export function enqueueDocumentProcessing(documentId: string) {
  const existingJob = inflightJobs.get(documentId);

  if (existingJob) {
    return existingJob;
  }

  pendingDocumentIds.push(documentId);

  const job = queueTail
    .catch(() => undefined)
    .then(async () => {
      await markDocumentQueued(documentId);
      removePendingDocument(documentId);
      activeDocumentId = documentId;

      return processStoredDocument(documentId);
    })
    .finally(() => {
      activeDocumentId = null;
      inflightJobs.delete(documentId);
    });

  queueTail = job.then(
    () => undefined,
    () => undefined,
  );
  inflightJobs.set(documentId, job);

  return job;
}
