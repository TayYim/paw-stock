import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    signIn: { email: vi.fn() },
    signUp: { email: vi.fn() },
  },
}));

import LoginPage from "@/app/login/page";

describe("login UI", () => {
  it("uses the Paw warm auth surface with Material Symbols branding", () => {
    const html = renderToStaticMarkup(<LoginPage />);

    expect(html).toContain("Paw Stock");
    expect(html).toContain("登录");
    expect(html).toContain("注册");
    expect(html).toContain("paw-login-shell");
    expect(html).toContain("paw-login-card");
    expect(html).toContain("paw-button-primary");
    expect(html).toContain("pets");
    expect(html).not.toContain("bg-slate-50");
    expect(html).not.toContain("bg-blue-600");
  });
});
