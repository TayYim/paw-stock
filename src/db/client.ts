import "dotenv/config";

import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { drizzle as drizzlePostgres } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import * as schema from "./schema";

const connectionString =
  process.env.DATABASE_URL ?? "postgres://pawstock:pawstock@localhost:5432/pawstock";
const pgliteDataDir = process.env.PAW_STOCK_PGLITE_DATA_DIR ?? ".tmp/paw-stock-pglite";

declare global {
  var pawStockDbRuntime:
    | {
        db: ReturnType<typeof drizzlePostgres<typeof schema>>;
        pool: { end(): Promise<void> };
      }
    | undefined;
}

function createDbRuntime() {
  if (process.env.PAW_STOCK_DB_DRIVER === "pglite") {
    const client = new PGlite(pgliteDataDir);
    return {
      db: drizzlePglite(client, { schema }) as unknown as ReturnType<
        typeof drizzlePostgres<typeof schema>
      >,
      pool: {
        async end() {
          await client.close();
        },
      },
    };
  }

  const pool = new Pool({
    connectionString,
    max: 10,
  });

  return {
    db: drizzlePostgres(pool, { schema }),
    pool,
  };
}

const runtime = globalThis.pawStockDbRuntime ?? createDbRuntime();

if (process.env.NODE_ENV !== "production") {
  globalThis.pawStockDbRuntime = runtime;
}

export const db = runtime.db;
export const pool = runtime.pool;
