import { expect, test, type Page } from "@playwright/test";
import { eq } from "drizzle-orm";

import { db } from "@/db/client";
import { householdMembers, invitations, user as users } from "@/db/schema";
import { auth } from "@/lib/auth";

test.describe("Paw Stock visual handoff contract", () => {
  test("renders the handoff screen matrix on phone and iPad", async ({ page }, testInfo) => {
    test.skip(
      !["phone-visual", "ipad-visual"].includes(testInfo.project.name),
      "visual handoff assertions run only in the dedicated visual projects",
    );
    const suffix = `${testInfo.project.name}-${Date.now()}`;

    await page.goto("/login");
    await expectHealthyPage(page, "登录");
    await expect(page.getByRole("heading", { name: "Paw Stock" })).toBeVisible();
    await captureVisualEvidence(page, testInfo.project.name, "01-login");

    await ensureOwnerSession(page);
    await createCategory(page, `Matrix 分类 ${suffix}`);
    await createItem(page, `Matrix 鸡肉主食罐 ${suffix}`);
    const itemId = idFromPath(page.url(), "items");
    await createCat(page, `Matrix 猫咪 ${suffix}`);
    const catId = idFromPath(page.url(), "cats");

    const routes = [
      { label: "首页", path: "/app" },
      { label: "入库", path: `/app/inbound?itemId=${itemId}` },
      { label: "消耗", path: `/app/consume?itemId=${itemId}` },
      { label: "库存", path: "/app/inventory" },
      { label: "物品详情", path: `/app/items/${itemId}` },
      { label: "新建物品", path: "/app/items/new" },
      { label: "编辑物品", path: `/app/items/${itemId}/edit` },
      { label: "临期", path: "/app/inventory/expiring" },
      { label: "低库存", path: "/app/inventory/low-stock" },
      { label: "补货", path: "/app/shopping" },
      { label: "猫咪", path: "/app/cats" },
      { label: "猫咪详情", path: `/app/cats/${catId}` },
      { label: "健康事件", path: `/app/health/new?catId=${catId}` },
      { label: "记录偏好", path: `/app/preferences/new?catId=${catId}&itemId=${itemId}` },
      { label: "通知", path: "/app/notifications" },
      { label: "设置", path: "/app/settings" },
      { label: "成员", path: "/app/settings/members" },
      { label: "邀请", path: "/app/settings/invitations" },
      { label: "自定义字段", path: "/app/settings/custom-fields" },
    ];

    for (const route of routes) {
      await page.goto(route.path);
      await expectHealthyPage(page, route.label);
      await expectResponsiveShell(page, testInfo.project.name);
      await captureVisualEvidence(page, testInfo.project.name, slugRoute(route.label));
    }
  });

  test("renders responsive shell, typography, and iPad master-detail behavior", async ({
    page,
  }, testInfo) => {
    test.skip(
      !["phone-visual", "ipad-visual"].includes(testInfo.project.name),
      "visual handoff assertions run only in the dedicated visual projects",
    );
    const suffix = `${testInfo.project.name}-${Date.now()}`;

    await ensureOwnerSession(page);
    await expectNoHorizontalScroll(page);
    await expectTypography(page);
    await expectMaterialSymbols(page, ["home", "inventory_2", "add_circle", "restaurant", "pets"]);
    await expectTapTargets(page, '[data-paw-shell="sidebar"]:visible, [data-paw-actions]:visible, [data-paw-bottom-nav]:visible');

    if (testInfo.project.name === "phone-visual") {
      await expect(page.getByRole("navigation", { name: "主导航" })).toBeVisible();
      await expect(page.locator('[data-paw-shell="sidebar"]')).toBeHidden();
      return;
    }

    await expect(page.locator('[data-paw-shell="sidebar"]')).toBeVisible();
    await expect(page.getByRole("navigation", { name: "主导航" })).toBeHidden();

    const itemName = `Visual 鸡肉主食罐 ${suffix}`;
    const catName = `Visual 猫咪 ${suffix}`;
    await createCategory(page, `Visual 分类 ${suffix}`);
    await createItem(page, itemName);
    await createCat(page, catName);

    await page.goto("/app/inventory");
    await expectNoHorizontalScroll(page);
    await expectMasterDetailGeometry(page, "inventory");
    await expect(page.locator('[data-paw-detail-empty="inventory"]')).toBeVisible();
    await page.getByRole("link", { name: new RegExp(itemName) }).click();
    await expect(page).toHaveURL(/itemId=/);
    await expect(page.locator('[data-paw-detail-panel="inventory"]')).toContainText(itemName);
    await page.goBack();
    await expect(page).not.toHaveURL(/itemId=/);

    await page.goto("/app/cats");
    await expectNoHorizontalScroll(page);
    await expectMasterDetailGeometry(page, "cats");
    await expect(page.locator('[data-paw-detail-empty="cats"]')).toBeVisible();
    await page.getByRole("link", { name: new RegExp(catName) }).click();
    await expect(page).toHaveURL(/catId=/);
    await expect(page.locator('[data-paw-detail-panel="cats"]')).toContainText(catName);
  });
});

async function ensureOwnerSession(page: Page) {
  const email = "visual-owner@example.test";
  const password = "PawStockE2E!123";

  await ensureVisualOwnerAccount(email, password);

  for (let attempt = 0; attempt < 5; attempt += 1) {
    if (await loginOwner(page, email, password)) return;
    await page.waitForTimeout(1_000);
  }

  if (await waitForOwnerDashboard(page, 5_000)) return;

  throw new Error("Unable to create or reuse visual owner account");
}

async function ensureVisualOwnerAccount(email: string, password: string) {
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing) return;

  const [existingMember] = await db
    .select({
      householdId: householdMembers.householdId,
      userId: householdMembers.userId,
    })
    .from(householdMembers)
    .limit(1);

  if (!existingMember) {
    await auth.api.signUpEmail({
      body: {
        email,
        password,
        name: "Visual Owner",
      },
    });
    return;
  }

  const code = `VISUAL${Date.now().toString(36).toUpperCase()}`.slice(0, 12);
  await db.insert(invitations).values({
    householdId: existingMember.householdId,
    code,
    role: "owner",
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    createdByUserId: existingMember.userId,
  });

  await auth.api.signUpEmail({
    body: {
      email,
      password,
      name: "Visual Owner",
      invitationCode: code,
    },
  } as unknown as Parameters<typeof auth.api.signUpEmail>[0]);
}

async function loginOwner(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("邮箱").fill(email);
  await page.getByLabel("密码").fill(password);
  await page.getByRole("button", { name: "登录 Paw Stock" }).click();
  return waitForApp(page, 3_000);
}

async function waitForApp(page: Page, timeout: number) {
  return waitForOwnerDashboard(page, timeout);
}

async function waitForOwnerDashboard(page: Page, timeout: number) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const isOwnerDashboard = await page
      .evaluate(() => {
        const text = document.body.innerText;
        return (
          window.location.pathname === "/app" &&
          text.includes("今天要处理什么？") &&
          text.includes("拥有者")
        );
      })
      .catch(() => false);
    if (isOwnerDashboard) return true;
    await page.waitForTimeout(250);
  }
  return false;
}

async function createCategory(page: Page, name: string) {
  await page.goto("/app/settings/categories");
  const form = page.locator("form").first();
  await form.getByLabel(/分类名称/).fill(name);
  await form.getByRole("button", { name: "创建分类" }).click();
  await expect(page.getByText("分类已创建")).toBeVisible();
  await expect(page.getByText(name)).toBeVisible();
}

async function createItem(page: Page, name: string) {
  await page.goto("/app/items/new");
  await page.getByLabel(/物品名称/).fill(name);
  await page.getByLabel(/默认单位/).fill("罐");
  await page.getByRole("button", { name: "创建物品" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
}

async function createCat(page: Page, name: string) {
  await page.goto("/app/cats/new");
  await page.getByLabel(/猫咪名字/).fill(name);
  const requiredMoodField = page.getByLabel(/E2E 猫性格/);
  if ((await requiredMoodField.count()) > 0) {
    await requiredMoodField.fill("温顺");
  }
  await page.getByRole("button", { name: "创建猫咪档案" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

async function expectTypography(page: Page) {
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const bodyFamily = window.getComputedStyle(document.body).fontFamily;
          const symbol = document.querySelector(".paw-ms");
          const rounded = document.querySelector(".paw-rounded");
          const symbolFamily = symbol ? window.getComputedStyle(symbol).fontFamily : "";
          const roundedFamily = rounded ? window.getComputedStyle(rounded).fontFamily : "";
          return { bodyFamily, roundedFamily, symbolFamily };
        }),
      { message: "global Paw Stock typography should be applied" },
    )
    .toMatchObject({
      bodyFamily: expect.stringContaining("Noto Sans SC"),
      roundedFamily: expect.stringContaining("Nunito"),
      symbolFamily: expect.stringContaining("Material Symbols Rounded"),
    });
}

async function expectMaterialSymbols(page: Page, names: string[]) {
  await expect
    .poll(() => page.evaluate(() => document.fonts.check("24px 'Material Symbols Rounded'")), {
      message: "local Material Symbols font should be loaded",
    })
    .toBe(true);

  const visibleSymbols = await page.locator(".paw-ms").evaluateAll((elements) =>
    elements
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        const style = window.getComputedStyle(element);
        return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none";
      })
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return { name: element.textContent?.trim(), width: rect.width, height: rect.height };
      }),
  );

  for (const name of names) {
    const matches = visibleSymbols.filter((symbol) => symbol.name === name);
    expect(matches.length, `${name} should be present`).toBeGreaterThan(0);
    expect(
      matches.some((symbol) => symbol.width <= 36 && symbol.height <= 40),
      `${name} should render as an icon glyph instead of visible ligature text`,
    ).toBe(true);
  }
}

async function expectNoHorizontalScroll(page: Page) {
  const hasNoHorizontalScroll = await page.evaluate(() => {
    const width = window.innerWidth;
    return document.documentElement.scrollWidth <= width && document.body.scrollWidth <= width;
  });
  expect(hasNoHorizontalScroll).toBe(true);
}

async function expectHealthyPage(page: Page, label: string) {
  await expect(page.locator("body")).toBeVisible();
  await expect(page.locator("nextjs-portal [data-nextjs-dialog-overlay]")).toHaveCount(0);
  await expectNoHorizontalScroll(page);
  const bodyText = await page.locator("body").innerText();
  expect(bodyText, `${label} should not show a framework error overlay`).not.toMatch(
    /Unhandled Runtime Error|Application error|Next\.js|Error:/,
  );
}

async function expectResponsiveShell(page: Page, projectName: string) {
  if (projectName === "ipad-visual") {
    await expect(page.locator('[data-paw-shell="sidebar"]')).toBeVisible();
    await expect(page.getByRole("navigation", { name: "主导航" })).toBeHidden();
    return;
  }

  await expect(page.getByRole("navigation", { name: "主导航" })).toBeVisible();
  await expect(page.locator('[data-paw-shell="sidebar"]')).toBeHidden();
}

async function captureVisualEvidence(page: Page, projectName: string, label: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({
    content: "nextjs-portal { display: none !important; }",
  });
  await page.screenshot({
    path: `/tmp/paw-stock-${projectName}-${label}.png`,
    fullPage: false,
  });
}

function slugRoute(label: string) {
  return label
    .normalize("NFKD")
    .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
}

function idFromPath(rawUrl: string, segment: string) {
  const url = new URL(rawUrl);
  const parts = url.pathname.split("/");
  const index = parts.indexOf(segment);
  if (index === -1 || !parts[index + 1]) throw new Error(`Unable to read ${segment} id from ${rawUrl}`);
  return parts[index + 1];
}

async function expectTapTargets(page: Page, rootSelector: string) {
  const tooSmall = await page.locator(rootSelector).locator('a[href]:visible, button:visible, [role="button"]:visible').evaluateAll(
    (elements) =>
      elements
        .map((element) => {
          const rect = element.getBoundingClientRect();
          const label =
            element.getAttribute("aria-label") ?? element.textContent?.replace(/\s+/g, " ").trim() ?? element.tagName;
          return { label, width: rect.width, height: rect.height };
        })
        .filter((entry) => entry.width < 44 || entry.height < 44),
  );

  expect(tooSmall).toEqual([]);
}

async function expectMasterDetailGeometry(page: Page, kind: "inventory" | "cats") {
  const shell = page.locator(`[data-paw-master-detail="${kind}"]`);
  const master = page.locator(`[data-paw-master="${kind}"]`);
  const detail = page.locator(`[data-paw-detail-panel="${kind}"]`);

  await expect(shell).toBeVisible();
  const [masterBox, detailBox, borderColor, overflow] = await Promise.all([
    master.boundingBox(),
    detail.boundingBox(),
    master.evaluate((element) => window.getComputedStyle(element).borderRightColor),
    shell.evaluate((element, panelKind) => {
      const masterElement = element.querySelector(`[data-paw-master="${panelKind}"]`);
      const detailElement = element.querySelector(`[data-paw-detail-panel="${panelKind}"]`);
      return {
        masterOverflow: masterElement ? window.getComputedStyle(masterElement).overflowY : "",
        detailOverflow: detailElement ? window.getComputedStyle(detailElement).overflowY : "",
      };
    }, kind),
  ]);

  expect(masterBox).not.toBeNull();
  expect(detailBox).not.toBeNull();
  expect(masterBox!.width).toBeGreaterThanOrEqual(400);
  expect(masterBox!.width).toBeLessThanOrEqual(412);
  expect(detailBox!.x).toBeGreaterThanOrEqual(masterBox!.x + masterBox!.width - 1);
  expect(borderColor).toBe("rgb(241, 222, 203)");
  expect(overflow).toEqual({ masterOverflow: "auto", detailOverflow: "auto" });
}
