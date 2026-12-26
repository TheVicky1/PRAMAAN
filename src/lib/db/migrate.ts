import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";

async function runMigrations(): Promise<void> {
  if (existsSync(".env.local") && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(".env.local");
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is not configured.");
  }

  const useSsl =
    process.env.PGSSLMODE !== "disable" &&
    (connectionString.includes("render.com") ||
      process.env.NODE_ENV === "production");

  const schemaPath = path.resolve(process.cwd(), "src/lib/db/schema.sql");
  const sql = readFileSync(schemaPath, "utf8");
  const pool = new Pool({
    connectionString,
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
  });
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query(sql);
    await client.query("COMMIT");
    console.log("PRAMAAN database schema applied successfully.");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

runMigrations().catch((error) => {
  console.error("Database migration failed:", error);
  process.exit(1);
});
