import { PGlite } from "@electric-sql/pglite";
import { count } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/pglite";
import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  catItemPreferences,
  cats,
  customFieldDefinitions,
  healthEvents,
  itemCategories,
  items,
  notifications,
  shoppingListItems,
  stockLots,
  stockMovements,
  storageLocations,
} from "@/db/schema";
import * as schema from "@/db/schema";

const execFileAsync = promisify(execFile);
const pnpm = process.platform === "win32" ? "pnpm.cmd" : "pnpm";

describe("seed script", () => {
  let dataDir: string;

  beforeEach(async () => {
    dataDir = await mkdtemp(join(tmpdir(), "paw-stock-seed-test-"));
  });

  afterEach(async () => {
    await rm(dataDir, { recursive: true, force: true });
  });

  it("rebuilds repeatable demo data with the required minimum coverage", async () => {
    await runCommand(["exec", "tsx", "tests/e2e/setup-db.ts"]);

    const firstSeed = await runCommand(["exec", "tsx", "src/db/seed.ts"]);
    expect(firstSeed.stdout).toContain("Paw Stock seed completed.");
    const firstSummary = await readSeedSummary(dataDir);

    const secondSeed = await runCommand(["exec", "tsx", "src/db/seed.ts"]);
    expect(secondSeed.stdout).toContain("Paw Stock seed completed.");
    const secondSummary = await readSeedSummary(dataDir);

    expect(secondSummary.counts).toEqual(firstSummary.counts);
    expect(secondSummary.counts).toMatchObject({
      cats: 4,
      items: 14,
      stockLots: 22,
      preferences: 9,
      healthEvents: 8,
      shoppingListItems: 6,
      notifications: 5,
      customFieldDefinitions: 4,
    });
    expect(secondSummary.counts.categories).toBeGreaterThanOrEqual(8);
    expect(secondSummary.counts.locations).toBeGreaterThanOrEqual(6);
    expect(secondSummary.counts.stockMovements).toBeGreaterThanOrEqual(10);
    expect(secondSummary.lotDateCoverage).toEqual({
      expired: true,
      expiring: true,
      normal: true,
      withoutExpiration: true,
    });
  }, 30_000);

  async function runCommand(args: string[]) {
    return execFileAsync(pnpm, args, {
      cwd: process.cwd(),
      env: {
        ...process.env,
        PAW_STOCK_DB_DRIVER: "pglite",
        PAW_STOCK_PGLITE_DATA_DIR: dataDir,
        BETTER_AUTH_SECRET: "seed-test-secret-with-at-least-32-chars",
        APP_URL: "http://localhost:3000",
        BETTER_AUTH_URL: "http://localhost:3000",
        NEXT_PUBLIC_APP_URL: "http://localhost:3000",
      },
      timeout: 30_000,
    });
  }
});

async function readSeedSummary(dataDir: string) {
  const pg = new PGlite(dataDir);
  const db = drizzle(pg, { schema });

  try {
    const [
      categoryCount,
      locationCount,
      catCount,
      itemCount,
      lotCount,
      movementCount,
      preferenceCount,
      healthEventCount,
      shoppingListItemCount,
      notificationCount,
      customFieldDefinitionCount,
      lots,
    ] = await Promise.all([
      tableCount(db, itemCategories),
      tableCount(db, storageLocations),
      tableCount(db, cats),
      tableCount(db, items),
      tableCount(db, stockLots),
      tableCount(db, stockMovements),
      tableCount(db, catItemPreferences),
      tableCount(db, healthEvents),
      tableCount(db, shoppingListItems),
      tableCount(db, notifications),
      tableCount(db, customFieldDefinitions),
      db.select({ expirationDate: stockLots.expirationDate }).from(stockLots),
    ]);

    return {
      counts: {
        categories: categoryCount,
        locations: locationCount,
        cats: catCount,
        items: itemCount,
        stockLots: lotCount,
        stockMovements: movementCount,
        preferences: preferenceCount,
        healthEvents: healthEventCount,
        shoppingListItems: shoppingListItemCount,
        notifications: notificationCount,
        customFieldDefinitions: customFieldDefinitionCount,
      },
      lotDateCoverage: lotDateCoverage(lots),
    };
  } finally {
    await pg.close();
  }
}

async function tableCount(db: ReturnType<typeof drizzle<typeof schema>>, table: PgTable) {
  const [row] = await db.select({ value: count() }).from(table);
  return row.value;
}

function lotDateCoverage(lots: Array<{ expirationDate: string | null }>) {
  const today = new Date().toISOString().slice(0, 10);
  const warningCutoff = new Date();
  warningCutoff.setDate(warningCutoff.getDate() + 30);
  const warningCutoffDate = warningCutoff.toISOString().slice(0, 10);

  return {
    expired: lots.some((lot) => lot.expirationDate !== null && lot.expirationDate < today),
    expiring: lots.some(
      (lot) =>
        lot.expirationDate !== null &&
        lot.expirationDate >= today &&
        lot.expirationDate <= warningCutoffDate,
    ),
    normal: lots.some((lot) => lot.expirationDate !== null && lot.expirationDate > warningCutoffDate),
    withoutExpiration: lots.some((lot) => lot.expirationDate === null),
  };
}
