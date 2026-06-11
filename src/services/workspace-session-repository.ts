import "server-only";

import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { WorkspaceSessionState } from "@/types/domain";

const storageRoot = process.env.DOCUMENTS_STORAGE_DIR
  ? path.resolve(process.cwd(), process.env.DOCUMENTS_STORAGE_DIR)
  : path.join(process.cwd(), "storage");
const sessionPath = path.join(storageRoot, "workspace-session.json");

async function ensureStorage() {
  await mkdir(storageRoot, { recursive: true });
}

export async function readWorkspaceSession() {
  await ensureStorage();

  try {
    const raw = await readFile(sessionPath, "utf8");
    return JSON.parse(raw) as WorkspaceSessionState;
  } catch {
    return null;
  }
}

export async function writeWorkspaceSession(session: WorkspaceSessionState) {
  await ensureStorage();
  await writeFile(sessionPath, JSON.stringify(session, null, 2), "utf8");
  return session;
}

export async function clearWorkspaceSession() {
  await ensureStorage();

  try {
    await rm(sessionPath, { force: true });
  } catch {
    return;
  }
}
