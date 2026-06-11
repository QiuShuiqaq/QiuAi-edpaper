import "server-only";

import { spawn } from "node:child_process";
import path from "node:path";

export type ParsedChunk = {
  text: string;
  pageNumber: number | null;
  sectionTitle: string | null;
};

export type ParsedDocument = {
  parserName: string;
  pageCount: number | null;
  chunks: ParsedChunk[];
  warnings?: string[];
  parseMode?: "text" | "ocr";
};

type ParseMode = "text" | "ocr";

type DoclingErrorPayload = {
  error?: string;
  detail?: string;
  hint?: string;
};

const DEFAULT_PARSER_TIMEOUT_MS = 300_000;

function getParserCommand() {
  return process.env.DOCUMENT_PARSER_PYTHON_BIN ?? "python";
}

function getParserScriptPath() {
  return path.join(process.cwd(), "scripts", "run_docling_parser.py");
}

function getLightweightParserScriptPath() {
  return path.join(process.cwd(), "scripts", "run_lightweight_parser.py");
}

function getParserTimeoutMs() {
  const rawValue = Number(process.env.DOCUMENT_PARSER_PROCESS_TIMEOUT_MS ?? "");

  if (!Number.isFinite(rawValue) || rawValue <= 0) {
    return DEFAULT_PARSER_TIMEOUT_MS;
  }

  return rawValue;
}

function isDocxFile(filePath: string) {
  return filePath.toLowerCase().endsWith(".docx");
}

function isPdfFile(filePath: string) {
  return filePath.toLowerCase().endsWith(".pdf");
}

function parseDoclingOutput(stdout: string) {
  try {
    return JSON.parse(stdout) as ParsedDocument;
  } catch {
    throw new Error("解析器返回了无法识别的结果。");
  }
}

function parseDoclingError(stderr: string) {
  const trimmed = stderr.trim();

  if (!trimmed) {
    return null;
  }

  try {
    return JSON.parse(trimmed) as DoclingErrorPayload;
  } catch {
    return null;
  }
}

function getPdfFallbackMessage(detail?: string) {
  if (detail?.toLowerCase().includes("bad_alloc")) {
    return "当前 PDF 在解析时内存压力过高，系统暂不建议继续重试。请先将原文转换为 DOCX 后重新上传。";
  }

  return "当前 PDF 暂时不好处理，尤其是扫描版、图片页、公式页较多的文档。请优先转换为 DOCX 后重新上传。";
}

function getDoclingFailureMessage(
  filePath: string,
  code: number | null,
  stderr: string,
) {
  const payload = parseDoclingError(stderr);

  if (isPdfFile(filePath)) {
    if (payload?.hint) {
      return `${getPdfFallbackMessage(payload.detail)} ${payload.hint}`;
    }

    return getPdfFallbackMessage(payload?.detail ?? stderr.trim());
  }

  if (!payload) {
    return `解析失败，退出码 ${code ?? "unknown"}。${stderr.trim() || "未返回更多错误细节。"}`;
  }

  return [payload.error, payload.detail, payload.hint].filter(Boolean).join(" ");
}

function runDoclingParser(
  filePath: string,
  mode: ParseMode,
): Promise<ParsedDocument> {
  const command = getParserCommand();
  const scriptPath = getParserScriptPath();

  return new Promise((resolve, reject) => {
    const child = spawn(command, [scriptPath, filePath, `--mode=${mode}`], {
      cwd: process.cwd(),
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    const timeoutMs = getParserTimeoutMs();

    let stdout = "";
    let stderr = "";
    let didTimeout = false;

    const timeoutHandle = setTimeout(() => {
      didTimeout = true;
      child.kill();
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", (error) => {
      clearTimeout(timeoutHandle);
      reject(
        new Error(
          `解析器不可用。请检查 Python 环境或 DOCUMENT_PARSER_PYTHON_BIN。${error.message}`,
        ),
      );
    });

    child.on("close", (code) => {
      clearTimeout(timeoutHandle);

      if (didTimeout) {
        if (isPdfFile(filePath)) {
          reject(
            new Error(
              "当前 PDF 处理超时，系统暂不建议继续重试。请先将原文转换为 DOCX 后重新上传。",
            ),
          );
          return;
        }

        reject(
          new Error(
            `文档解析超时，单篇文档处理超过 ${Math.round(timeoutMs / 1000)} 秒。请稍后重试。`,
          ),
        );
        return;
      }

      if (code !== 0) {
        reject(new Error(getDoclingFailureMessage(filePath, code, stderr)));
        return;
      }

      try {
        resolve(parseDoclingOutput(stdout));
      } catch (error) {
        reject(error);
      }
    });
  });
}

function runLightweightParser(filePath: string): Promise<ParsedDocument> {
  const command = getParserCommand();
  const scriptPath = getLightweightParserScriptPath();

  return new Promise((resolve, reject) => {
    const child = spawn(command, [scriptPath, filePath], {
      cwd: process.cwd(),
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", (error) => {
      reject(
        new Error(
          `轻量解析器不可用。请检查 Python 环境或后备解析脚本。${error.message}`,
        ),
      );
    });

    child.on("close", (code) => {
      if (code !== 0) {
        reject(
          new Error(
            `轻量解析器执行失败。${stderr.trim() || "未返回更多错误细节。"}`,
          ),
        );
        return;
      }

      try {
        resolve(parseDoclingOutput(stdout));
      } catch (error) {
        reject(error);
      }
    });
  });
}

export async function parseWithDocling(filePath: string): Promise<ParsedDocument> {
  if (isDocxFile(filePath)) {
    return runLightweightParser(filePath);
  }

  return runDoclingParser(filePath, "text");
}

export async function parseWithDoclingRecovery(
  filePath: string,
): Promise<ParsedDocument> {
  if (isDocxFile(filePath)) {
    return runLightweightParser(filePath);
  }

  const firstPass = await runDoclingParser(filePath, "text");

  if (firstPass.chunks.length > 0) {
    return {
      ...firstPass,
      parseMode: firstPass.parseMode ?? "text",
      warnings: firstPass.warnings ?? [],
    };
  }

  const secondPass = await runDoclingParser(filePath, "ocr");

  return {
    ...secondPass,
    parseMode: secondPass.parseMode ?? "ocr",
    warnings: [
      ...(secondPass.warnings ?? []),
      "首轮文本提取未获得可用内容，系统已自动尝试 OCR 恢复。",
    ],
  };
}
