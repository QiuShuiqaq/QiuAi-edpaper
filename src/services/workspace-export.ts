import "server-only";

import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type {
  CitationEvidence,
  WorkspaceDraftSnapshot,
  WorkspaceExportFormat,
} from "@/types/domain";

function normalizeLines(text: string) {
  return text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function buildEvidenceAppendix(evidence: CitationEvidence[]) {
  if (evidence.length === 0) {
    return [];
  }

  return evidence.map(
    (item) =>
      `${item.label} ${item.documentTitle} | ${item.sectionTitle} | ${
        item.pageNumber !== null ? `第 ${item.pageNumber} 页` : "页码待补充"
      }\n${item.excerpt}`,
  );
}

function buildMarkdown(
  draft: WorkspaceDraftSnapshot,
  evidence: CitationEvidence[],
  topic: string,
) {
  const bodyLines = normalizeLines(draft.text);
  const appendix = buildEvidenceAppendix(evidence);

  return [
    `# ${draft.title}`,
    "",
    `主题：${topic}`,
    "",
    ...bodyLines,
    "",
    "## 证据附录",
    "",
    ...(appendix.length > 0 ? appendix : ["未附带证据。"]),
    "",
  ].join("\n");
}

async function buildDocx(
  draft: WorkspaceDraftSnapshot,
  evidence: CitationEvidence[],
  topic: string,
) {
  const bodyLines = normalizeLines(draft.text);
  const appendix = buildEvidenceAppendix(evidence);

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            text: draft.title,
            heading: HeadingLevel.TITLE,
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: `主题：${topic}`,
                italics: true,
              }),
            ],
          }),
          ...bodyLines.map(
            (line) =>
              new Paragraph({
                children: [new TextRun(line)],
                spacing: { after: 240 },
              }),
          ),
          new Paragraph({
            text: "证据附录",
            heading: HeadingLevel.HEADING_1,
          }),
          ...(appendix.length > 0
            ? appendix.map(
                (line) =>
                  new Paragraph({
                    children: [new TextRun(line)],
                    spacing: { after: 240 },
                  }),
              )
            : [new Paragraph("未附带证据。")]),
        ],
      },
    ],
  });

  return Buffer.from(await Packer.toBuffer(doc));
}

function wrapText(text: string, maxChars = 90) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;

    if (next.length > maxChars) {
      if (current) {
        lines.push(current);
      }
      current = word;
    } else {
      current = next;
    }
  }

  if (current) {
    lines.push(current);
  }

  return lines;
}

async function buildPdf(
  draft: WorkspaceDraftSnapshot,
  evidence: CitationEvidence[],
  topic: string,
) {
  const pdf = await PDFDocument.create();
  let page = pdf.addPage([595, 842]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const appendix = buildEvidenceAppendix(evidence);
  const pageMargin = 48;
  let cursorY = 794;

  function ensureSpace(linesNeeded = 1, lineHeight = 18) {
    if (cursorY - linesNeeded * lineHeight < pageMargin) {
      page = pdf.addPage([595, 842]);
      cursorY = 794;
    }
  }

  function drawLine(text: string, size = 12, isBold = false) {
    ensureSpace();
    page.drawText(text, {
      x: pageMargin,
      y: cursorY,
      size,
      font: isBold ? bold : font,
      color: rgb(0.12, 0.11, 0.09),
    });
    cursorY -= size + 8;
  }

  drawLine(draft.title, 20, true);
  drawLine(`主题：${topic}`, 11);
  cursorY -= 8;

  for (const line of normalizeLines(draft.text)) {
    for (const wrapped of wrapText(line)) {
      drawLine(wrapped, 12);
    }
    cursorY -= 6;
  }

  cursorY -= 8;
  drawLine("证据附录", 16, true);

  const appendixLines = appendix.length > 0 ? appendix : ["未附带证据。"];

  for (const line of appendixLines) {
    for (const wrapped of wrapText(line, 84)) {
      drawLine(wrapped, 11);
    }
    cursorY -= 6;
  }

  return Buffer.from(await pdf.save());
}

export function getExportMimeType(format: WorkspaceExportFormat) {
  switch (format) {
    case "markdown":
      return "text/markdown; charset=utf-8";
    case "docx":
      return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    case "pdf":
      return "application/pdf";
  }
}

export function getExportFilename(
  title: string,
  format: WorkspaceExportFormat,
) {
  const safe =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "workspace-draft";

  const extension = format === "markdown" ? "md" : format;
  return `${safe}.${extension}`;
}

export async function exportWorkspaceDraft(input: {
  topic: string;
  format: WorkspaceExportFormat;
  draft: WorkspaceDraftSnapshot;
  evidence: CitationEvidence[];
}) {
  if (!input.draft.text.trim()) {
    throw new Error("导出前需要提供非空草稿。");
  }

  switch (input.format) {
    case "markdown":
      return Buffer.from(
        buildMarkdown(input.draft, input.evidence, input.topic),
        "utf8",
      );
    case "docx":
      return buildDocx(input.draft, input.evidence, input.topic);
    case "pdf":
      return buildPdf(input.draft, input.evidence, input.topic);
  }
}
