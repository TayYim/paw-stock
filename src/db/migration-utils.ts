import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const STATEMENT_BREAKPOINT = "--> statement-breakpoint";

export async function listSqlMigrationFiles(
  migrationsDir = path.join(process.cwd(), "src/db/migrations"),
) {
  const entries = await readdir(migrationsDir, { withFileTypes: true });

  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".sql"))
    .map((entry) => path.join(migrationsDir, entry.name))
    .sort((a, b) => path.basename(a).localeCompare(path.basename(b)));
}

export async function loadSqlMigrationStatements(
  migrationsDir = path.join(process.cwd(), "src/db/migrations"),
) {
  const migrationFiles = await listSqlMigrationFiles(migrationsDir);
  const migrationSql = await Promise.all(
    migrationFiles.map((file) => readFile(file, "utf8")),
  );

  return migrationSql.flatMap(migrationStatements);
}

export function migrationStatements(sql: string) {
  return sql
    .split(STATEMENT_BREAKPOINT)
    .map((statement) => statement.trim())
    .filter(Boolean);
}
