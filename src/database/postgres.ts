import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";

let pool: Pool | null = null;
let schemaReadyPromise: Promise<void> | null = null;

function getDatabaseUrl() {
  return process.env.DATABASE_URL?.trim() ?? "";
}

export function isDatabaseEnabled() {
  return getDatabaseUrl().length > 0;
}

function createPool() {
  return new Pool({
    connectionString: getDatabaseUrl(),
  });
}

export function getPostgresPool() {
  if (!isDatabaseEnabled()) {
    throw new Error("DATABASE_URL 未配置，PostgreSQL 不可用。");
  }

  if (!pool) {
    pool = createPool();
  }

  return pool;
}

async function readSchemaSql() {
  const schemaPath = path.join(
    process.cwd(),
    "src",
    "database",
    "postgres-schema.sql",
  );

  return readFile(schemaPath, "utf8");
}

export async function ensurePostgresSchema() {
  if (!isDatabaseEnabled()) {
    return;
  }

  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      const sql = await readSchemaSql();
      const currentPool = getPostgresPool();
      await currentPool.query(sql);
    })().catch((error) => {
      schemaReadyPromise = null;
      throw error;
    });
  }

  await schemaReadyPromise;
}
