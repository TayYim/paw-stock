import { afterEach, describe, expect, it, vi } from "vitest";

const originalEnv = process.env;
const defaultBetterAuthSecret = "dev-only-change-me-32-characters-minimum";
const productionBetterAuthSecret = "production-secret-with-at-least-32-chars";

async function importEnvWith(overrides: NodeJS.ProcessEnv) {
  vi.resetModules();

  const nextEnv: NodeJS.ProcessEnv = { ...originalEnv };
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) {
      delete nextEnv[key];
    } else {
      nextEnv[key] = value;
    }
  }
  process.env = nextEnv;

  return import("@/lib/env");
}

describe("env", () => {
  afterEach(() => {
    process.env = originalEnv;
    vi.resetModules();
  });

  it("rejects production without an explicit auth secret", async () => {
    await expect(
      importEnvWith({
        NODE_ENV: "production",
        BETTER_AUTH_SECRET: undefined,
      }),
    ).rejects.toThrow(/BETTER_AUTH_SECRET/);
  });

  it("rejects the development auth secret in production", async () => {
    await expect(
      importEnvWith({
        NODE_ENV: "production",
        BETTER_AUTH_SECRET: defaultBetterAuthSecret,
      }),
    ).rejects.toThrow(/BETTER_AUTH_SECRET/);
  });

  it("accepts an explicit production auth secret", async () => {
    const { env } = await importEnvWith({
      NODE_ENV: "production",
      BETTER_AUTH_SECRET: productionBetterAuthSecret,
    });

    expect(env.BETTER_AUTH_SECRET).toBe(productionBetterAuthSecret);
  });

  it("keeps the development auth secret fallback outside production", async () => {
    const { env } = await importEnvWith({
      NODE_ENV: "test",
      BETTER_AUTH_SECRET: undefined,
    });

    expect(env.BETTER_AUTH_SECRET).toBe(defaultBetterAuthSecret);
  });
});
