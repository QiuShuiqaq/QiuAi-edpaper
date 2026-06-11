import type { DocumentFormat, DocumentIngestionStatus } from "@/types/domain";

export const acceptedDocumentExtensions = [".pdf", ".docx"];

export const acceptedDocumentMimeTypes = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

export function getDocumentStatusLabel(status: DocumentIngestionStatus) {
  switch (status) {
    case "uploaded":
      return "已上传";
    case "queued":
      return "待处理";
    case "processing":
      return "处理中";
    case "ready":
      return "已就绪";
    case "failed":
      return "处理失败";
    default:
      return "未知状态";
  }
}

export function getDocumentFormat(filename: string): DocumentFormat | null {
  const normalized = filename.toLowerCase();

  if (normalized.endsWith(".pdf")) {
    return "pdf";
  }

  if (normalized.endsWith(".docx")) {
    return "docx";
  }

  return null;
}

export function formatBytes(sizeBytes: number | null | undefined) {
  if (!sizeBytes || sizeBytes <= 0) {
    return "大小未知";
  }

  const units = ["B", "KB", "MB", "GB"];
  let value = sizeBytes;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  const decimals = unitIndex === 0 ? 0 : 1;
  return `${value.toFixed(decimals)} ${units[unitIndex]}`;
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) {
    return "刚刚";
  }

  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}
