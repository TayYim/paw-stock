import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

describe("documented frontend stack", () => {
  it("uses React Hook Form in the login/register form", () => {
    const source = readFileSync(resolve(root, "src/app/login/login-client.tsx"), "utf8");

    expect(source).toContain("react-hook-form");
    expect(source).toContain("useForm<");
  });

  it("keeps shadcn/ui configuration and component conventions in the repo", () => {
    const componentsConfigPath = resolve(root, "components.json");
    const buttonSource = readFileSync(resolve(root, "src/components/ui/button.tsx"), "utf8");

    expect(existsSync(componentsConfigPath)).toBe(true);
    expect(JSON.parse(readFileSync(componentsConfigPath, "utf8"))).toMatchObject({
      aliases: {
        components: "@/components",
        ui: "@/components/ui",
      },
    });
    expect(buttonSource).toContain("class-variance-authority");
    expect(buttonSource).toContain('data-slot="button"');
  });
});
