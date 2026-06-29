import { expect, test } from "@playwright/test";

test.describe("Inbound workflow", () => {
  test("creates a missing item from inbound and returns to the inbound form", async ({ page }) => {
    const ownerEmail = `inbound-owner-${Date.now()}@example.test`;
    const itemName = `E2E 入库新物品 ${Date.now()}`;

    await page.goto("/login");
    await page.getByRole("button", { name: "注册" }).click();
    await page.getByLabel("昵称").fill("E2E Inbound Owner");
    await page.getByLabel("邮箱").fill(ownerEmail);
    await page.getByLabel("密码").fill("PawStockE2E!123");
    await page.getByRole("button", { name: "创建账户" }).click();
    await page.waitForURL("**/app", { timeout: 15_000 });

    await page.goto("/app/settings/categories");
    await page.getByLabel(/分类名称/).fill("E2E 入库分类");
    await page.getByRole("button", { name: "创建分类" }).click();
    await expect(page.getByText("E2E 入库分类")).toBeVisible();

    await page.goto("/app/inbound");
    await expect(page.getByRole("heading", { name: "找不到要入库的物品？" })).toBeVisible();
    await expect(page.getByRole("link", { name: "新物品" })).toHaveAttribute("href", "/app/inbound?mode=new");
    await expect(page.getByRole("button", { name: "快速新建物品" })).toHaveCount(0);
    await expectNoHorizontalScroll(page);

    await page.getByRole("link", { name: "新建物品并继续入库" }).click();
    await page.waitForURL("**/app/inbound?mode=new", { timeout: 10_000 });
    await expect(page.getByRole("heading", { name: "新建物品，再继续入库" })).toBeVisible();
    await page.getByLabel(/物品名称/).fill(itemName);
    await page.getByLabel(/默认单位/).fill("袋");
    await page.getByRole("button", { name: "创建物品" }).click();

    await page.waitForURL("**/app/inbound?itemId=**", { timeout: 15_000 });
    const validInboundUrl = page.url();
    await expect(page.getByText("物品已创建，请继续填写入库批次")).toBeVisible();
    await expect(page.getByLabel("搜索入库物品", { exact: true })).toBeVisible();
    await expect(page.locator('select[name="itemId"]')).toContainText(itemName);

    await page.goto("/app/inbound?itemId=00000000-0000-4000-8000-000000009999");
    await expect(page.getByText("没有找到链接中的物品")).toBeVisible();
    await expect(page.getByText("已通过链接预选物品")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "确认入库" })).toHaveCount(0);

    await page.goto(validInboundUrl);

    await page.getByLabel("数量").fill("4");
    await page.getByLabel("单位").fill("袋");
    await page.getByRole("button", { name: "确认入库" }).click();
    await expect(page.getByText("入库成功，库存已更新")).toBeVisible();
    await expect(page.getByText("4 袋").first()).toBeVisible();
    await expectNoHorizontalScroll(page);
  });
});

async function expectNoHorizontalScroll(page: import("@playwright/test").Page) {
  const hasNoHorizontalScroll = await page.evaluate(() => {
    const width = window.innerWidth;
    return document.documentElement.scrollWidth <= width && document.body.scrollWidth <= width;
  });
  expect(hasNoHorizontalScroll).toBe(true);
}
