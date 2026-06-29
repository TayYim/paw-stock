import { basename } from "node:path";
import { describe, expect, it } from "vitest";

import { listSqlMigrationFiles, loadSqlMigrationStatements } from "@/db/migration-utils";

describe("E2E migration setup", () => {
  it("loads every top-level SQL migration in filename order", async () => {
    const migrationFiles = await listSqlMigrationFiles();

    expect(migrationFiles.map((file) => basename(file))).toEqual([
      "0000_youthful_storm.sql",
      "0001_guard_inventory_history.sql",
      "0002_melodic_jubilee.sql",
    ]);
  });

  it("includes the current Asia/Shanghai schema default migration", async () => {
    const statements = await loadSqlMigrationStatements();

    expect(statements).toContain(
      `ALTER TABLE "households" ALTER COLUMN "timezone" SET DEFAULT 'Asia/Shanghai';`,
    );
  });
});
