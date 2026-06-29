import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/server/queries/cats", () => ({
  getCatsPageData: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/app/cats",
  useRouter: () => ({
    push: vi.fn(),
  }),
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
        context={userContext()}
        shellData={shellData()}
      >
        <p>主要内容</p>
      </AppShell>,
    );

    expect(html).toContain('data-paw-shell="sidebar"');
    expect(html).toContain("lg:ml-[236px]");
    expect(html).toContain("lg:max-w-none");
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
    expect(html).toContain('data-paw-master-detail="cats"');
    expect(html).toContain('data-paw-detail-panel="cats"');
    expect(html).toContain("lg:flex");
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

  it("keeps the desktop master list as one scan-friendly column", () => {
    const html = renderToStaticMarkup(
      <CatList
        cats={[
          cat({ id: "momo", name: "年糕" }),
          cat({ id: "lizi", name: "栗子" }),
        ]}
        panelHrefForCat={(entry) => `/app/cats?catId=${entry.id}`}
      />,
    );

    expect(html).toContain('class="grid gap-3"');
    expect(html).not.toContain("md:grid-cols-2");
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

function shellData() {
  return {
    unreadNotifications: 0,
    shoppingNeeded: 0,
  };
}
