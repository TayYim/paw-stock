import { PGlite } from "@electric-sql/pglite";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";

import { loadSqlMigrationStatements } from "@/db/migration-utils";

const dataDir = process.env.PAW_STOCK_PGLITE_DATA_DIR ?? ".tmp/e2e-pglite";

async function main() {
  await rm(dataDir, { recursive: true, force: true });
  await mkdir(path.dirname(dataDir), { recursive: true });
  const client = new PGlite(dataDir);

  for (const statement of await loadSqlMigrationStatements()) {
    await client.exec(statement);
  }

  await client.close();
  console.log(`E2E PGlite database prepared at ${dataDir}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
