import { expect, test, type Locator, type Page } from "@playwright/test";
import { resolve } from "node:path";

import { db } from "@/db/client";
import { householdMembers, invitations } from "@/db/schema";

const photoFixturePath = resolve(process.cwd(), "public/icons/icon-192.png");

test.describe("Paw Stock mobile acceptance smoke", () => {
  test("serves PWA assets and keeps the offline shell mobile-safe", async ({ page, request }) => {
    await page.goto("/login");
    await expect(page.locator("body")).toBeVisible();
    await waitForServiceWorkerControl(page);
    await expectNoHorizontalScroll(page);

    const manifest = await request.get("/manifest.webmanifest");
    expect(manifest.ok()).toBe(true);
    const manifestBody = (await manifest.json()) as {
      name?: string;
      short_name?: string;
      start_url?: string;
      scope?: string;
      display?: string;
      theme_color?: string;
      icons?: Array<{ src?: string; sizes?: string; type?: string; purpose?: string }>;
    };
    expect(manifestBody).toMatchObject({
      name: "Paw Stock",
      short_name: "Paw Stock",
      start_url: "/",
      scope: "/",
      display: "standalone",
      theme_color: "#2563eb",
    });
    expect(manifestBody.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml" }),
        expect.objectContaining({ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }),
        expect.objectContaining({
          src: "/icons/icon-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "maskable",
        }),
      ]),
    );

    const serviceWorker = await request.get("/sw.js");
    expect(serviceWorker.ok()).toBe(true);
    const serviceWorkerBody = await serviceWorker.text();
    expect(serviceWorkerBody).toContain("/api/auth");
    expect(serviceWorkerBody).toContain("/api/export");
    expect(serviceWorkerBody).toContain("/api/upload");

    const offline = await request.get("/offline");
    expect(offline.ok()).toBe(true);
    expect(await offline.text()).toContain("当前处于离线状态");

    await page.evaluate(async () => {
      await fetch("/api/auth/session").catch(() => null);
    });
    let cachedPaths = await cachedRequestPaths(page);
    expect(cachedPaths).toContain("/offline");
    expect(cachedPaths).toContain("/login");
    expect(cachedPaths.some((path) => path.startsWith("/api/"))).toBe(false);

    await page.context().setOffline(true);
    try {
      await page.goto("/app");
      await expect(page.getByRole("heading", { name: "当前处于离线状态" })).toBeVisible();
      await expectNoHorizontalScroll(page);
      cachedPaths = await cachedRequestPaths(page);
      expect(cachedPaths.some((path) => path.startsWith("/api/"))).toBe(false);
    } finally {
      await page.context().setOffline(false);
    }
  });

  test("allows later users to register without an invitation and start their own household", async ({ page }) => {
    const firstEmail = `open-owner-${Date.now()}@example.test`;
    const secondEmail = `open-direct-${Date.now()}@example.test`;

    await page.goto("/login");
    await page.getByRole("button", { name: "注册" }).click();
    await page.getByLabel("昵称").fill("Open Owner");
    await page.getByLabel("邮箱").fill(firstEmail);
    await page.getByLabel("密码").fill("PawStockE2E!123");
    await page.getByRole("button", { name: "创建账户" }).click();
    await page.waitForURL("**/app", { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "今天要处理什么？" })).toBeVisible();

    await page.goto("/app/settings");
    await page.getByRole("button", { name: "退出登录" }).click();
    await page.waitForURL("**/login", { timeout: 10_000 });

    await page.getByRole("button", { name: "注册" }).click();
    await page.getByLabel("昵称").fill("Open Direct");
    await page.getByLabel("邮箱").fill(secondEmail);
    await page.getByLabel("密码").fill("PawStockE2E!123");
    await expect(page.getByLabel(/邀请码/)).toHaveValue("");
    await page.getByRole("button", { name: "创建账户" }).click();
    await page.waitForURL("**/app", { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "今天要处理什么？" })).toBeVisible();

    await page.goto("/app/settings");
    await expect(page.getByText(secondEmail)).toBeVisible();
    await expect(page.getByText("直接注册会创建新的家庭空间；邀请码只用于加入已有家庭。")).toBeVisible();
  });

  test("registers an owner and opens the household dashboard", async ({ page }) => {
    const ownerEmail = `owner-${Date.now()}@example.test`;
    const viewerEmail = `viewer-${Date.now()}@example.test`;
    const barcode = `E2E-${Date.now()}`;
    const scannedBarcode = "E2E-SCAN-001";
    const ownerInvitationCode = await createOwnerInvitationIfHouseholdExists();

    await page.goto("/login");
    await expectNoHorizontalScroll(page);

    await page.getByRole("button", { name: "注册" }).click();
    await page.getByLabel("昵称").fill("E2E Owner");
    await page.getByLabel("邮箱").fill(ownerEmail);
    await page.getByLabel("密码").fill("PawStockE2E!123");
    if (ownerInvitationCode) {
      await page.getByLabel(/邀请码/).fill(ownerInvitationCode);
    }
    await page.getByRole("button", { name: "创建账户" }).click();

    await page.waitForURL("**/app", { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "今天要处理什么？" })).toBeVisible();
    await expect(page.getByRole("heading", { name: /家庭$/ })).toBeVisible();
    const skipLink = page.getByRole("link", { name: "跳到主要内容" });
    await expect(skipLink).toHaveAttribute("href", "#main-content");
    await skipLink.focus();
    await expect(skipLink).toBeFocused();
    await skipLink.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();
    await expect(page.getByRole("navigation", { name: "主导航" }).getByRole("link", { name: "首页" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expectNoHorizontalScroll(page);

    await page.goto("/app/settings");
    await expect(page.getByRole("heading", { name: "账户" })).toBeVisible();
    await expect(page.getByText(ownerEmail)).toBeVisible();
    await expect(page.getByText("直接注册会创建新的家庭空间；邀请码只用于加入已有家庭。")).toBeVisible();
    await page.getByRole("button", { name: "退出登录" }).click();
    await page.waitForURL("**/login", { timeout: 10_000 });
    await page.goto("/app");
    await page.waitForURL("**/login", { timeout: 10_000 });
    await page.getByLabel("邮箱").fill(ownerEmail);
    await page.getByLabel("密码").fill("PawStockE2E!123");
    await page.getByRole("button", { name: "登录 Paw Stock" }).click();
    await page.waitForURL("**/app", { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "今天要处理什么？" })).toBeVisible();
    await expectNoHorizontalScroll(page);

    await page.goto("/app/settings/categories");
    await page.getByLabel(/分类名称/).fill("E2E 主食罐");
    await page.getByRole("button", { name: "创建分类" }).click();
    await expect(page.getByText("E2E 主食罐")).toBeVisible();
    await expectNoHorizontalScroll(page);

    await page.goto("/app/settings/locations");
    await page.getByLabel(/位置名称/).fill("E2E 储物柜");
    await page.getByLabel(/位置说明/).fill("E2E 自动化测试位置");
    await page.getByRole("button", { name: "创建位置" }).click();
    await expect(page.getByText("E2E 储物柜")).toBeVisible();
    await expectNoHorizontalScroll(page);

    await createCustomField(page, {
      entityType: "cat",
      fieldType: "text",
      key: "catMood",
      label: "E2E 猫性格",
      required: true,
    });
    await createCustomField(page, {
      entityType: "item",
      fieldType: "number",
      key: "itemPrice",
      label: "E2E 单价",
    });
    await createCustomField(page, {
      entityType: "stock_lot",
      fieldType: "select",
      key: "lotSource",
      label: "E2E 批次来源",
      options: "网购\n线下",
    });
    await createCustomField(page, {
      entityType: "health_event",
      fieldType: "rating",
      key: "healthScore",
      label: "E2E 健康评分",
    });

    await page.goto("/app/cats/new");
    await page.getByLabel(/猫咪名字/).fill("E2E 猫咪");
    await page.locator('input[name="photoFile"]').setInputFiles(photoFixturePath);
    await page.getByLabel(/E2E 猫性格/).fill("谨慎");
    await page.getByRole("button", { name: "创建猫咪档案" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "E2E 猫咪" })).toBeVisible();
    const catId = idFromPath(page.url(), "cats");
    await expect(page.getByRole("img", { name: "E2E 猫咪 照片" })).toHaveAttribute(
      "src",
      /\/api\/uploads\/households\//,
    );
    await expect(page.getByText("E2E 猫性格")).toBeVisible();
    await expect(page.getByText("谨慎")).toBeVisible();
    await expectNoHorizontalScroll(page);

    await page.goto("/app/items/new");
    await page.getByLabel(/物品名称/).fill("E2E 鸡肉主食罐");
    await page.getByLabel(/默认单位/).fill("罐");
    await page.locator('input[name="photoFile"]').setInputFiles(photoFixturePath);
    await page.getByLabel("E2E 单价").fill("19.8");
    await page.getByRole("button", { name: "创建物品" }).click();
    await expect(page.getByRole("heading", { level: 2, name: "E2E 鸡肉主食罐" })).toBeVisible();
    const itemId = idFromPath(page.url(), "items");
    await expect(page.getByRole("img", { name: "E2E 鸡肉主食罐 照片" })).toHaveAttribute(
      "src",
      /\/api\/uploads\/households\//,
    );
    await expect(page.getByText("E2E 单价")).toBeVisible();
    await expect(page.getByText("itemPrice")).toHaveCount(0);
    await expect(page.getByText("19.8")).toBeVisible();
    await expectNoHorizontalScroll(page);

    await page.goto("/app/items/new");
    await page.getByLabel(/物品名称/).fill("E2E 低库存冻干");
    await page.getByLabel(/默认单位/).fill("袋");
    await page.getByLabel("低库存阈值").fill("3");
    await page.getByRole("button", { name: "创建物品" }).click();
    await expect(page.getByRole("heading", { level: 2, name: "E2E 低库存冻干" })).toBeVisible();
    const lowStockItemId = idFromPath(page.url(), "items");
    await expectNoHorizontalScroll(page);

    await page.goto("/app/inventory/low-stock");
    await expect(page.getByText("E2E 低库存冻干")).toBeVisible();
    await page.getByRole("button", { name: "加入补货清单" }).first().click();
    await expect(page.getByText("已加入补货清单")).toBeVisible();

    await page.goto("/app/shopping");
    await expect(page.getByRole("heading", { name: "E2E 低库存冻干" })).toBeVisible();
    await expect(page.getByText("待购买", { exact: true }).first()).toBeVisible();
    await page.locator('select[name="status"]').selectOption("ordered");
    await page.getByRole("button", { name: "更新" }).click();
    await expect(page.getByText("补货状态已更新")).toBeVisible();
    await expect(page.getByText("已下单", { exact: true }).first()).toBeVisible();
    await page.getByRole("link", { name: "收到后入库" }).click();
    await page.waitForURL("**/app/inbound?itemId=**&shoppingListItemId=**", { timeout: 10_000 });
    await expect(page.locator('select[name="itemId"]')).toContainText("E2E 低库存冻干");
    await page.getByLabel("数量").fill("3");
    await page.getByLabel("单位").fill("袋");
    await page.getByLabel("E2E 批次来源").selectOption("网购");
    await page.getByRole("button", { name: "确认入库" }).click();
    await expect(page.getByText("入库成功，库存已更新")).toBeVisible();
    await page.goto(`/app/items/${lowStockItemId}`);
    await expect(page.getByText("E2E 批次来源")).toBeVisible();
    await expect(page.getByText("lotSource")).toHaveCount(0);
    await expect(page.getByText("网购")).toBeVisible();
    await page.goto("/app/shopping");
    await expect(page.getByRole("heading", { name: "E2E 低库存冻干" })).toBeVisible();
    await expect(page.getByText("已收到", { exact: true }).first()).toBeVisible();
    await expectNoHorizontalScroll(page);

    await page.goto(`/app/inbound?itemId=${itemId}`);
    await page.getByLabel("数量").fill("12");
    await page.getByLabel("单位").fill("罐");
    await page.getByRole("button", { name: "确认入库" }).click();
    await expect(page.getByText("入库成功，库存已更新")).toBeVisible();
    await expect(page.getByText("12 罐").first()).toBeVisible();
    await expectNoHorizontalScroll(page);

    await page.goto(`/app/items/${itemId}`);
    await page.getByLabel("新条码").fill(barcode);
    await page.getByRole("button", { name: "绑定条码" }).click();
    await expect(page.getByText("条码已绑定")).toBeVisible();
    await expect(page.getByText(barcode)).toBeVisible();

    await page.goto("/app/inventory");
    await expectInventoryFilterLayout(page);
    await page.getByLabel("手动输入条码").fill(barcode);
    await page.getByRole("button", { name: "查找" }).click();
    await page.waitForURL(`**/app/items/${itemId}`, { timeout: 10_000 });
    await expect(page.getByText(barcode)).toBeVisible();
    await expectNoHorizontalScroll(page);

    await page.getByRole("button", { name: "扫描并绑定" }).click();
    await expect(page.locator("video")).toBeVisible();
    await expect(page.getByText("条码已绑定")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(scannedBarcode)).toBeVisible();
    await page.goto("/app/inventory");
    await page.getByRole("button", { name: "扫描条码" }).click();
    await page.waitForURL(`**/app/items/${itemId}`, { timeout: 15_000 });
    await expect(page.getByText(scannedBarcode)).toBeVisible();
    await expectNoHorizontalScroll(page);

    const unknownBarcode = `${barcode}-UNKNOWN`;
    await page.goto("/app/inventory");
    await page.getByLabel("手动输入条码").fill(unknownBarcode);
    await page.getByRole("button", { name: "查找" }).click();
    await expect(page.getByText("未找到该条码绑定的物品。")).toBeVisible();
    await page.getByRole("link", { name: "创建新物品并绑定条码" }).click();
    await page.waitForURL(`**/app/items/new?barcode=${unknownBarcode}`, { timeout: 10_000 });
    await expect(page.getByLabel("包装条码")).toHaveValue(unknownBarcode);

    await page.goto(`/app/preferences/new?catId=${catId}&itemId=${itemId}`);
    await page.getByLabel("偏好标签").selectOption("love");
    await page.getByLabel("评分 1-5").fill("5");
    await page.getByLabel("反应标签").fill("爱吃");
    await page.getByLabel("备注").fill("E2E 偏好记录");
    await page.getByRole("button", { name: "保存偏好" }).click();
    await expect(page.getByText("偏好记录已保存")).toBeVisible();
    await expect(page.getByText("E2E 鸡肉主食罐")).toBeVisible();
    await expect(page.getByText("E2E 偏好记录")).toBeVisible();
    await expectNoHorizontalScroll(page);

    await page.goto(`/app/health/new?catId=${catId}`);
    await page.getByLabel(/发生时间/).fill("2026-06-01T09:30");
    await page.getByLabel(/标题/).fill("E2E 健康事件");
    await page.getByLabel(/描述/).fill("E2E 关联物品后的健康观察");
    await page.getByLabel("关联物品").selectOption(itemId);
    await page.getByLabel("E2E 健康评分").fill("4");
    await page.getByRole("button", { name: "保存健康事件" }).click();
    await expect(page.getByText("健康事件已记录")).toBeVisible();
    await expect(page.getByText("E2E 健康事件")).toBeVisible();
    await expect(page.getByText("E2E 健康评分")).toBeVisible();
    await expect(page.getByText("healthScore")).toHaveCount(0);
    await expectNoHorizontalScroll(page);

    await page.goto(`/app/consume?itemId=${itemId}`);
    await page.getByLabel("数量").fill("1");
    await page.getByLabel("关联猫咪").selectOption(catId);
    await page.getByLabel("备注").fill("E2E 健康关联消耗");
    await page.getByRole("button", { name: "确认扣减" }).click();
    await expect(page.getByText(/消耗已记录：已按 FEFO/)).toBeVisible();
    await page.goto(`/app/items/${itemId}`);
    await expect(page.getByText("11 罐").first()).toBeVisible();

    await page.goto(`/app/consume?itemId=${itemId}`);
    await page.getByLabel("数量").fill("999");
    await page.getByRole("button", { name: "确认扣减" }).click();
    await expect(page.getByText(/库存不足，当前仅剩 11/).first()).toBeVisible();
    await page.goto(`/app/items/${itemId}`);
    await expect(page.getByText("11 罐").first()).toBeVisible();

    await page.goto(`/app/health/new?catId=${catId}`);
    await page.getByLabel(/发生时间/).fill("2026-06-01T10:30");
    await page.getByLabel(/标题/).fill("E2E 消耗关联健康事件");
    await page.getByLabel(/描述/).fill("只选择关联消耗记录，也应显示在物品详情。");
    const movementValue = await page
      .getByLabel("关联消耗记录")
      .locator("option", { hasText: "E2E 鸡肉主食罐" })
      .first()
      .getAttribute("value");
    expect(movementValue).toBeTruthy();
    await page.getByLabel("关联消耗记录").selectOption(movementValue!);
    await page.getByRole("button", { name: "保存健康事件" }).click();
    await expect(page.getByText("健康事件已记录")).toBeVisible();
    await expect(page.getByText("E2E 消耗关联健康事件")).toBeVisible();
    await expectNoHorizontalScroll(page);

    await page.goto(`/app/items/${itemId}`);
    await expect(page.getByText("E2E 偏好记录")).toBeVisible();
    await expect(page.getByText("E2E 健康事件")).toBeVisible();
    await expect(page.getByText("E2E 消耗关联健康事件")).toBeVisible();

    await page.goto("/app/settings/invitations");
    await page.getByLabel("邀请角色").selectOption("viewer");
    await page.getByRole("button", { name: "生成邀请码" }).click();
    await expect(page.getByText(/邀请码已生成/)).toBeVisible();
    const invitationCode = invitationCodeFromText(await page.locator("body").innerText());

    await page.context().clearCookies();
    await page.goto("/login");
    await page.getByRole("button", { name: "注册" }).click();
    await page.getByLabel("昵称").fill("E2E Viewer");
    await page.getByLabel("邮箱").fill(viewerEmail);
    await page.getByLabel("密码").fill("PawStockE2E!123");
    await page.getByLabel(/邀请码/).fill(invitationCode);
    await page.getByRole("button", { name: "创建账户" }).click();
    await page.waitForURL("**/app", { timeout: 15_000 });
    await expect(page.getByText("只读", { exact: true }).first()).toBeVisible();

    await page.goto("/app/inbound");
    await expect(page.getByText("只读账号无法执行入库操作")).toBeVisible();
    await expect(page.getByRole("button", { name: "确认入库" })).toHaveCount(0);
    await expectNoHorizontalScroll(page);

    await page.goto("/app/preferences/new");
    await expect(page.getByText("当前账号为只读权限，本页写操作已隐藏。")).toBeVisible();
    await expect(page.getByRole("button", { name: "保存偏好" })).toHaveCount(0);

    await page.goto("/app/health/new");
    await expect(page.getByText("当前账号为只读权限，本页写操作已隐藏。")).toBeVisible();
    await expect(page.getByRole("button", { name: "保存健康事件" })).toHaveCount(0);

    await page.goto(`/app/items/${itemId}/edit`);
    await expect(page.getByText("当前账号不能编辑物品")).toBeVisible();

    await page.goto("/app/settings/invitations");
    await expect(page.getByText("当前账号为只读权限，本页写操作已隐藏。")).toBeVisible();
    await expect(page.getByRole("button", { name: "生成邀请码" })).toHaveCount(0);
    await expectNoHorizontalScroll(page);
  });
});

function idFromPath(url: string, segment: string) {
  const path = new URL(url).pathname.split("/");
  const index = path.indexOf(segment);
  const id = index >= 0 ? path[index + 1] : undefined;
  if (!id) throw new Error(`Expected ${segment} id in ${url}`);
  return id;
}

function invitationCodeFromText(text: string) {
  const code = text.match(/[A-Z0-9]{12}/)?.[0];
  expect(code).toBeTruthy();
  return code!;
}

async function createCustomField(
  page: Page,
  field: {
    entityType: "cat" | "item" | "stock_lot" | "health_event";
    fieldType: "text" | "number" | "date" | "boolean" | "select" | "multi_select" | "rating";
    key: string;
    label: string;
    options?: string;
    required?: boolean;
  },
) {
  await page.goto("/app/settings/custom-fields");
  const form = page.locator("form").first();
  await form.locator('select[name="entityType"]').selectOption(field.entityType);
  await form.locator('select[name="fieldType"]').selectOption(field.fieldType);
  await form.locator('input[name="key"]').fill(field.key);
  await form.locator('input[name="label"]').fill(field.label);
  if (field.options) {
    await form.locator('textarea[name="options"]').fill(field.options);
  }
  if (field.required) {
    await form.locator('input[name="required"][type="checkbox"]').check();
  }
  await form.getByRole("button", { name: "创建字段" }).click();
  await expect(page.getByText("自定义字段已保存")).toBeVisible();
  await expect(page.getByRole("heading", { name: field.label })).toBeVisible();
}

async function expectNoHorizontalScroll(page: Page) {
  const hasNoHorizontalScroll = await page.evaluate(() => {
    const width = window.innerWidth;
    return document.documentElement.scrollWidth <= width && document.body.scrollWidth <= width;
  });
  expect(hasNoHorizontalScroll).toBe(true);
}

async function expectInventoryFilterLayout(page: Page) {
  await page.setViewportSize({ width: 700, height: 430 });
  const filters = page.locator('form[action="/app/inventory"]:visible');
  await expect(filters).toHaveCount(1);
  await filters.scrollIntoViewIfNeeded();
  await expectControlsInsideContainer(filters, [
    { locator: filters.locator('input[name="q"]'), minWidth: 150 },
    { locator: filters.locator('select[name="category"]'), minWidth: 150 },
    { locator: filters.locator('select[name="status"]'), minWidth: 150 },
    { locator: filters.getByRole("button", { name: "筛选" }), minWidth: 96 },
  ]);
  await expectNoOverlappingBoxes([
    ["搜索", filters.locator('input[name="q"]')],
    ["分类", filters.locator('select[name="category"]')],
    ["状态", filters.locator('select[name="status"]')],
    ["筛选", filters.getByRole("button", { name: "筛选" })],
  ]);
  await expectNoHorizontalScroll(page);
  await page.setViewportSize({ width: 375, height: 812 });
}

async function expectControlsInsideContainer(
  container: Locator,
  controls: Array<{ locator: Locator; minWidth: number }>,
) {
  const containerBox = await container.boundingBox();
  expect(containerBox).toBeTruthy();
  if (!containerBox) return;

  for (const control of controls) {
    const box = await control.locator.boundingBox();
    expect(box).toBeTruthy();
    if (!box) continue;

    expect(box.width).toBeGreaterThanOrEqual(control.minWidth);
    expect(box.x).toBeGreaterThanOrEqual(containerBox.x);
    expect(box.x + box.width).toBeLessThanOrEqual(containerBox.x + containerBox.width);
  }
}

async function expectNoOverlappingBoxes(controls: Array<[name: string, locator: Locator]>) {
  const boxes = [];
  for (const [name, locator] of controls) {
    const box = await locator.boundingBox();
    expect(box, `${name} should have a layout box`).toBeTruthy();
    if (box) boxes.push({ name, box });
  }

  for (let index = 0; index < boxes.length; index += 1) {
    for (let nextIndex = index + 1; nextIndex < boxes.length; nextIndex += 1) {
      const current = boxes[index];
      const next = boxes[nextIndex];
      const horizontallyOverlaps =
        current.box.x < next.box.x + next.box.width && next.box.x < current.box.x + current.box.width;
      const verticallyOverlaps =
        current.box.y < next.box.y + next.box.height && next.box.y < current.box.y + current.box.height;

      expect(horizontallyOverlaps && verticallyOverlaps, `${current.name} should not overlap ${next.name}`).toBe(
        false,
      );
    }
  }
}

async function createOwnerInvitationIfHouseholdExists() {
  const [existingMember] = await db
    .select({
      householdId: householdMembers.householdId,
      userId: householdMembers.userId,
    })
    .from(householdMembers)
    .limit(1);

  if (!existingMember) return undefined;

  const code = `E2EOWNER${Date.now().toString(36).toUpperCase()}`.slice(0, 12);
  await db.insert(invitations).values({
    householdId: existingMember.householdId,
    code,
    role: "owner",
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    createdByUserId: existingMember.userId,
  });

  return code;
}

async function waitForServiceWorkerControl(page: Page) {
  await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) {
      throw new Error("Service workers are not available in this browser");
    }
    await navigator.serviceWorker.ready;
  });

  if (
    !(await page.evaluate(() =>
      Boolean("serviceWorker" in navigator && navigator.serviceWorker.controller),
    ))
  ) {
    await page.reload();
    await page.waitForFunction(() =>
      Boolean("serviceWorker" in navigator && navigator.serviceWorker.controller),
    );
  }
}

async function cachedRequestPaths(page: Page) {
  return page.evaluate(async () => {
    const paths = [];
    for (const cacheName of await caches.keys()) {
      const cache = await caches.open(cacheName);
      for (const request of await cache.keys()) {
        paths.push(new URL(request.url).pathname);
      }
    }
    return paths.sort();
  });
}
