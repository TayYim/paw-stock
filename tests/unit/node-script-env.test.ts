import { spawnSync } from "node:child_process";
import { describe, expect, test } from "vitest";

describe("node script environment loading", () => {
  test("db client loads DATABASE_URL from local .env when process env omits it", () => {
    const code = `
      delete process.env.DATABASE_URL;
      await import("./src/db/client.ts");
      console.log(process.env.DATABASE_URL ?? "");
    `;

    const result = spawnSync(process.execPath, ["--import", "tsx", "-e", code], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        DATABASE_URL: undefined,
      },
      encoding: "utf8",
    });

    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toContain("postgres://pawstock:");
  });
});
