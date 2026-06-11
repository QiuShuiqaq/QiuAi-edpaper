import { readFile } from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim();

if (!databaseUrl) {
  console.error("DATABASE_URL is required before initializing PostgreSQL.");
  process.exit(1);
}

const schemaPath = path.join(process.cwd(), "src", "database", "postgres-schema.sql");
const sql = await readFile(schemaPath, "utf8");
const pool = new Pool({
  connectionString: databaseUrl,
});

try {
  await pool.query(sql);
  console.log("PostgreSQL schema initialized successfully.");
} finally {
  await pool.end();
}
