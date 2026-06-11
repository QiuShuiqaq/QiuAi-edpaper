import "server-only";

import { access, mkdir } from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { ensurePostgresSchema, getPostgresPool, isDatabaseEnabled } from "@/database/postgres";
import { getModelConfig } from "@/lib/model-config";
import type {
  SystemCapabilityReport,
  SystemCapabilityStatus,
  SystemHealthReport,
} from "@/types/system";

function resolveStorageRoot() {
  return process.env.DOCUMENTS_STORAGE_DIR
    ? path.resolve(process.cwd(), process.env.DOCUMENTS_STORAGE_DIR)
    : path.join(process.cwd(), "storage");
}

function resolveParserScriptPath() {
  return path.join(process.cwd(), "scripts", "run_docling_parser.py");
}

function resolveParserArtifactsPath() {
  return process.env.DOCUMENT_PARSER_ARTIFACTS_DIR
    ? path.resolve(process.cwd(), process.env.DOCUMENT_PARSER_ARTIFACTS_DIR)
    : path.join(process.cwd(), "storage", "docling-models");
}

function getParserCommand() {
  return process.env.DOCUMENT_PARSER_PYTHON_BIN?.trim() || "python";
}

async function pathExists(targetPath: string) {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

function createReport(
  status: SystemCapabilityStatus,
  summary: string,
  details: string[] = [],
): SystemCapabilityReport {
  return {
    status,
    summary,
    details,
  };
}

function getOverallStatus(
  reports: SystemCapabilityReport[],
): SystemCapabilityStatus {
  if (reports.some((report) => report.status === "unavailable")) {
    return "unavailable";
  }

  if (reports.some((report) => report.status === "degraded")) {
    return "degraded";
  }

  return "ready";
}

async function getRuntimeReport() {
  return createReport("ready", "Next.js Node.js runtime is available.", [
    `node=${process.version}`,
    `platform=${process.platform}`,
  ]);
}

async function getStorageReport() {
  const storageRoot = resolveStorageRoot();
  const uploadsRoot = path.join(storageRoot, "uploads");
  const artifactsRoot = path.join(storageRoot, "artifacts");

  try {
    await mkdir(uploadsRoot, { recursive: true });
    await mkdir(artifactsRoot, { recursive: true });

    return createReport("ready", "Local storage directories are writable.", [
      `storageRoot=${storageRoot}`,
      `uploadsRoot=${uploadsRoot}`,
      `artifactsRoot=${artifactsRoot}`,
    ]);
  } catch (error) {
    return createReport(
      "unavailable",
      "Local storage directories are unavailable.",
      [
        `storageRoot=${storageRoot}`,
        error instanceof Error ? error.message : "Unknown storage error.",
      ],
    );
  }
}

async function getDatabaseReport() {
  if (!isDatabaseEnabled()) {
    return createReport(
      "degraded",
      "DATABASE_URL is not configured. The app will use local storage fallback.",
      ["database=disabled"],
    );
  }

  try {
    await ensurePostgresSchema();
    const pool = getPostgresPool();
    const result = await pool.query("select current_database() as name");
    const databaseName = String(result.rows[0]?.name ?? "unknown");

    return createReport("ready", "PostgreSQL and pgvector schema are reachable.", [
      `database=${databaseName}`,
    ]);
  } catch (error) {
    return createReport(
      "degraded",
      "PostgreSQL is configured but not reachable. Local fallback remains available.",
      [error instanceof Error ? error.message : "Unknown database error."],
    );
  }
}

type ParserRuntimeProbe = {
  status?: string;
  python?: string;
  artifactsPath?: string;
  artifactsPresent?: boolean;
};

function parseParserProbeOutput(output: string): ParserRuntimeProbe | null {
  try {
    return JSON.parse(output) as ParserRuntimeProbe;
  } catch {
    return null;
  }
}

async function runParserRuntimeCheck(command: string, scriptPath: string) {
  return new Promise<{ ok: boolean; output: string }>((resolve) => {
    const child = spawn(command, [scriptPath, "--probe"], {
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
      resolve({ ok: false, output: error.message });
    });

    child.on("close", (code) => {
      resolve({
        ok: code === 0,
        output: (stdout || stderr).trim(),
      });
    });
  });
}

async function getParserReport() {
  const command = getParserCommand();
  const scriptPath = resolveParserScriptPath();
  const artifactsPath = resolveParserArtifactsPath();
  const scriptExists = await pathExists(scriptPath);
  const artifactsExist = await pathExists(artifactsPath);
  const runtimeCheck = scriptExists
    ? await runParserRuntimeCheck(command, scriptPath)
    : { ok: false, output: "Parser script is missing." };
  const runtimeProbe = parseParserProbeOutput(runtimeCheck.output);

  const details = [
    `pythonBin=${command}`,
    `scriptPath=${scriptPath}`,
    `artifactsPath=${artifactsPath}`,
  ];

  if (!scriptExists) {
    return createReport("unavailable", "Docling parser script is missing.", details);
  }

  if (!runtimeCheck.ok) {
    return createReport(
      "degraded",
      "Python runtime is not callable. Document parsing will fail until the parser runtime is fixed.",
      [...details, runtimeCheck.output || "Parser runtime probe failed."],
    );
  }

  if (runtimeProbe?.python) {
    details.push(`probePython=${runtimeProbe.python}`);
  }

  if (typeof runtimeProbe?.artifactsPresent === "boolean") {
    details.push(`probeArtifactsPresent=${runtimeProbe.artifactsPresent}`);
  } else {
    details.push(runtimeCheck.output || "parser runtime available");
  }

  if (!artifactsExist) {
    return createReport(
      "degraded",
      "Docling artifacts directory is missing. Upload processing cannot complete yet.",
      details,
    );
  }

  return createReport("ready", "Docling parser script and runtime are callable.", details);
}

async function getProviderReport() {
  const config = getModelConfig();
  const details = [
    `baseUrl=${config.baseUrl}`,
    `model=${config.model}`,
    `embeddingModel=${config.embeddingModel}`,
  ];

  if (!config.apiKeyPresent) {
    return createReport(
      "degraded",
      "OPENAI_API_KEY is missing. Generation and embeddings will run in deterministic fallback mode.",
      details,
    );
  }

  return createReport(
    "ready",
    "Provider configuration is present for OpenAI-compatible requests.",
    details,
  );
}

export async function getSystemHealthReport(): Promise<SystemHealthReport> {
  const [runtime, storage, database, parser, provider] = await Promise.all([
    getRuntimeReport(),
    getStorageReport(),
    getDatabaseReport(),
    getParserReport(),
    getProviderReport(),
  ]);

  return {
    status: getOverallStatus([runtime, storage, database, parser, provider]),
    generatedAt: new Date().toISOString(),
    runtime,
    storage,
    database,
    parser,
    provider,
  };
}
