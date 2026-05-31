import { PGlite } from "@electric-sql/pglite";
import { mkdir, rm, readFile } from "node:fs/promises";
import path from "node:path";

const dataDir = process.env.PAW_STOCK_PGLITE_DATA_DIR ?? ".tmp/e2e-pglite";
const migrationPath = path.join(process.cwd(), "src/db/migrations/0000_youthful_storm.sql");

async function main() {
  await rm(dataDir, { recursive: true, force: true });
  await mkdir(path.dirname(dataDir), { recursive: true });
  const client = new PGlite(dataDir);
  const migrationSql = await readFile(migrationPath, "utf8");

  for (const statement of migrationStatements(migrationSql)) {
    await client.exec(statement);
  }

  await client.close();
  console.log(`E2E PGlite database prepared at ${dataDir}`);
}

function migrationStatements(sql: string) {
  return sql
    .split("--> statement-breakpoint")
    .map((statement) => statement.trim())
    .filter(Boolean);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
