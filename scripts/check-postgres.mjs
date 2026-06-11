import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim();

if (!databaseUrl) {
  console.error("DATABASE_URL is required before checking PostgreSQL.");
  process.exit(1);
}

const requiredTables = [
  "articles",
  "citations",
  "document_chunks",
  "documents",
  "embeddings",
  "projects",
  "user_settings",
];

const pool = new Pool({
  connectionString: databaseUrl,
});

try {
  const extensionResult = await pool.query(
    "select extname from pg_extension where extname = 'vector'",
  );
  const tableResult = await pool.query(
    "select tablename from pg_tables where schemaname = 'public' order by tablename",
  );

  const hasVector = extensionResult.rows.length > 0;
  const tables = tableResult.rows.map((row) => String(row.tablename));
  const missingTables = requiredTables.filter((table) => !tables.includes(table));

  if (!hasVector) {
    console.error("pgvector extension is missing.");
    process.exit(1);
  }

  if (missingTables.length > 0) {
    console.error(`Missing tables: ${missingTables.join(", ")}`);
    process.exit(1);
  }

  console.log("PostgreSQL check passed.");
  console.log(`Tables: ${tables.join(", ")}`);
} finally {
  await pool.end();
}
