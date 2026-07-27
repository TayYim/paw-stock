import { readFileSync } from "node:fs";

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/app",
}));

import { BottomNav } from "@/components/layout/bottom-nav";
import { AppShell } from "@/components/layout/app-shell";

describe("interactive contrast states", () => {
  it("uses a readable selected state for the bottom navigation", () => {
    const html = renderToStaticMarkup(<BottomNav />);

    expect(html).toContain('aria-current="page"');
    expect(html).toContain("paw-nav-active");
    expect(html).toContain("text-[var(--paw-primary-deep)]");
    expect(html).not.toContain("bg-zinc-950 text-white");
  });

  it("removes the default black mobile tap highlight from links and buttons", () => {
    const css = readFileSync("src/app/globals.css", "utf8");

    expect(css).toContain("-webkit-tap-highlight-color: transparent");
    expect(css).toContain("cursor: pointer");
    expect(css).toContain("focus-visible");
    expect(css).toContain("outline: 2px solid #EC6F2C");
    expect(css).not.toContain("color: inherit");
  });

  it("renders a keyboard skip link before the sticky app navigation", () => {
    const html = renderToStaticMarkup(
      <AppShell
        context={{
          user: {
            id: "user-1",
            email: "owner@example.test",
            name: "Owner",
          },
          household: {
            id: "household-1",
            name: "猫屋",
            timezone: "Asia/Shanghai",
            expirationWarningDays: 30,
          },
          role: "owner",
          availableHouseholds: [],
        }}
        shellData={{ unreadNotifications: 0, shoppingNeeded: 0 }}
      >
        <p>主要内容</p>
      </AppShell>,
    );

    expect(html).toContain('href="#main-content"');
    expect(html).toContain("跳到主要内容");
    expect(html).toContain('id="main-content"');
    expect(html).toContain('tabindex="-1"');
  });
});
