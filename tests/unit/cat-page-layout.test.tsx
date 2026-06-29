import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/server/queries/cats", () => ({
  getCatsPageData: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/app/cats",
}));

import CatsPage from "@/app/app/cats/page";
import { CatList } from "@/components/cats/cat-list";
import { AppShell } from "@/components/layout/app-shell";
import { getCatsPageData } from "@/server/queries/cats";
import type { CatListItem } from "@/server/queries/cats";

const getCatsPageDataMock = vi.mocked(getCatsPageData);

describe("cat page responsive layout", () => {
  it("lets authenticated app chrome expand beyond the phone width on landscape screens", () => {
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
      >
        <p>主要内容</p>
      </AppShell>,
    );

    expect(html).toContain("md:max-w-3xl");
    expect(html).toContain("lg:max-w-5xl");
    expect(html).toContain("xl:max-w-6xl");
  });

  it("uses a wide cats page shell with a desktop filter rail and content area", async () => {
    getCatsPageDataMock.mockResolvedValueOnce({
      context: userContext(),
      cats: [cat({ id: "momo", name: "年糕" })],
      filters: { q: "" },
      canCreate: true,
    });

    const html = renderToStaticMarkup(
      await CatsPage({ searchParams: Promise.resolve({}) }),
    );

    expect(html).toContain("max-w-6xl");
    expect(html).toContain("lg:grid-cols-[18rem_minmax(0,1fr)]");
    expect(html).toContain("lg:sticky");
  });

  it("renders cat cards as a stable multi-column grid on wider viewports", () => {
    const html = renderToStaticMarkup(
      <CatList
        cats={[
          cat({ id: "momo", name: "年糕" }),
          cat({ id: "lizi", name: "栗子" }),
          cat({ id: "doubao", name: "豆包" }),
        ]}
      />,
    );

    expect(html).toContain("md:grid-cols-2");
    expect(html).toContain("xl:grid-cols-3");
    expect(html).toContain("h-full");
  });
});

function cat(overrides: Partial<CatListItem>): CatListItem {
  return {
    id: "cat",
    name: "猫咪",
    photoPath: null,
    birthDate: null,
    sex: "unknown",
    neutered: null,
    weightKg: null,
    currentStatus: "normal",
    medicalSummary: null,
    notes: null,
    customFields: {},
    latestHealthEvent: null,
    ...overrides,
  };
}

function userContext() {
  return {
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
    role: "owner" as const,
    availableHouseholds: [],
  };
}
