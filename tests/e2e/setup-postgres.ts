import "dotenv/config";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { Client } from "pg";

const defaultDatabaseUrl =
  process.env.PAW_STOCK_E2E_DATABASE_URL ?? deriveE2eDatabaseUrl(process.env.DATABASE_URL);
const migrationPath = path.join(process.cwd(), "src/db/migrations/0000_youthful_storm.sql");

async function main() {
  const databaseUrl = new URL(defaultDatabaseUrl);
  const databaseName = databaseUrl.pathname.slice(1);
  if (!/^[A-Za-z0-9_]+$/.test(databaseName)) {
    throw new Error(`Unsafe E2E database name: ${databaseName}`);
  }

  const adminUrl = new URL(databaseUrl);
  adminUrl.pathname = "/postgres";

  const admin = new Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  try {
    await admin.query(
      "select pg_terminate_backend(pid) from pg_stat_activity where datname = $1 and pid <> pg_backend_pid()",
      [databaseName],
    );
    await admin.query(`drop database if exists ${quoteIdentifier(databaseName)}`);
    await admin.query(`create database ${quoteIdentifier(databaseName)}`);
  } finally {
    await admin.end();
  }

  const client = new Client({ connectionString: databaseUrl.toString() });
  await client.connect();
  try {
    const migrationSql = await readFile(migrationPath, "utf8");
    for (const statement of migrationStatements(migrationSql)) {
      await client.query(statement);
    }
  } finally {
    await client.end();
  }

  console.log(`E2E PostgreSQL database prepared at ${redactUrl(databaseUrl)}`);
}

function deriveE2eDatabaseUrl(rawDatabaseUrl: string | undefined) {
  const url = new URL(rawDatabaseUrl ?? "postgres://pawstock:pawstock@localhost:5432/pawstock");
  const sourceName = url.pathname.slice(1) || "pawstock";
  url.pathname = `/${sourceName}_e2e`;
  return url.toString();
}

function migrationStatements(sql: string) {
  return sql
    .split("--> statement-breakpoint")
    .map((statement) => statement.trim())
    .filter(Boolean);
}

function quoteIdentifier(value: string) {
  return `"${value.replaceAll('"', '""')}"`;
}

function redactUrl(url: URL) {
  const redacted = new URL(url.toString());
  if (redacted.password) redacted.password = "xxxxx";
  return redacted.toString();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
