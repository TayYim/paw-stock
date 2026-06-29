import { expect, test, type Page } from "@playwright/test";

test.describe("Fresh account workflow", () => {
  test("keeps empty-account flows usable and creates the first stock item from inbound", async ({ page }) => {
    const ownerEmail = `fresh-owner-${Date.now()}@example.test`;
    const itemName = `全新账户冻干 ${Date.now()}`;

    await page.goto("/login");
    await page.getByRole("button", { name: "注册" }).click();
    await page.getByLabel("昵称").fill("Fresh Account Owner");
    await page.getByLabel("邮箱").fill(ownerEmail);
    await page.getByLabel("密码").fill("PawStockE2E!123");
    await page.getByRole("button", { name: "创建账户" }).click();
    await page.waitForURL("**/app", { timeout: 15_000 });

    await expect(page.getByRole("heading", { name: "今天要处理什么？", exact: true })).toBeVisible();
    await expect(page.getByText("库存状态正常")).toBeVisible();
    await expect(page.getByText("还没有猫咪")).toBeVisible();
    await expect(page.getByText("暂无库存流水")).toBeVisible();
    await expectNoHorizontalScroll(page);

    await page.goto("/app/inventory");
    await expect(page.getByRole("heading", { name: "库存", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "还没有物品" }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "创建物品" })).toBeVisible();

    await page.goto("/app/consume");
    await expect(page.getByRole("heading", { name: "消耗", exact: true })).toBeVisible();
    await expect(page.getByText("没有可消耗库存")).toBeVisible();

    await page.goto("/app/inventory/low-stock");
    await expect(page.getByRole("heading", { name: "低库存", exact: true })).toBeVisible();
    await expect(page.getByText("没有低库存")).toBeVisible();

    await page.goto("/app/inventory/expiring");
    await expect(page.getByRole("heading", { name: "临期与已过期", exact: true })).toBeVisible();
    await expect(page.getByText("没有已过期批次")).toBeVisible();
    await expect(page.getByText("没有临期批次")).toBeVisible();

    await page.goto("/app/shopping");
    await expect(page.getByRole("heading", { name: "补货清单", exact: true })).toBeVisible();
    await expect(page.getByText("暂无物品可选")).toBeVisible();
    await expect(page.getByText("补货清单为空")).toBeVisible();

    await page.goto("/app/cats");
    await expect(page.getByRole("heading", { name: "猫咪", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "还没有猫咪档案" }).first()).toBeVisible();

    await page.goto("/app/cats/new");
    await expect(page.getByRole("heading", { name: "新增猫咪", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "创建猫咪档案" })).toBeVisible();

    await page.goto("/app/health/new");
    await expect(page.getByRole("heading", { name: "记录健康事件", exact: true })).toBeVisible();
    await expect(page.getByText("还没有猫咪")).toBeVisible();

    await page.goto("/app/preferences/new");
    await expect(page.getByRole("heading", { name: "记录偏好", exact: true })).toBeVisible();
    await expect(page.getByText("缺少可记录对象")).toBeVisible();

    await page.goto("/app/settings/categories");
    await expect(page.getByRole("heading", { name: "用品分类", exact: true })).toBeVisible();
    await expect(page.getByText("暂无分类")).toBeVisible();

    await page.goto("/app/settings/locations");
    await expect(page.getByRole("heading", { name: "存放位置", exact: true })).toBeVisible();
    await expect(page.getByText("暂无存放位置")).toBeVisible();

    await page.goto("/app/inbound");
    await expect(page.getByRole("heading", { name: "入库", exact: true })).toBeVisible();
    await expect(page.getByText("还没有物品")).toBeVisible();
    await expect(page.getByRole("link", { name: "新建物品并继续入库" })).toBeVisible();

    await page.getByRole("link", { name: "新建物品并继续入库" }).click();
    await page.waitForURL("**/app/inbound?mode=new", { timeout: 10_000 });
    await expect(page.getByRole("heading", { name: "新建物品，再继续入库" })).toBeVisible();
    await expect(page.getByText("默认分类")).toBeVisible();
    await page.getByLabel(/物品名称/).fill(itemName);
    await page.getByLabel(/默认单位/).fill("袋");
    await page.getByRole("button", { name: "创建物品" }).click();

    await page.waitForURL("**/app/inbound?itemId=**", { timeout: 15_000 });
    await expect(page.getByText("物品已创建，请继续填写入库批次")).toBeVisible();
    await expect(page.locator('select[name="itemId"]')).toContainText(itemName);
    await page.getByLabel("数量").fill("3");
    await page.getByLabel("单位").fill("袋");
    await page.getByRole("button", { name: "确认入库" }).click();

    await expect(page.getByText("入库成功，库存已更新")).toBeVisible();
    await expect(page.getByText("3 袋").first()).toBeVisible();

    await page.goto("/app/settings/categories");
    await expect(page.getByText("默认分类")).toBeVisible();

    await page.goto("/app/consume");
    await expect(page.locator('select[name="itemId"]')).toContainText(itemName);
    await expectNoHorizontalScroll(page);
  });
});

async function expectNoHorizontalScroll(page: Page) {
  const hasNoHorizontalScroll = await page.evaluate(() => {
    const width = window.innerWidth;
    return document.documentElement.scrollWidth <= width && document.body.scrollWidth <= width;
  });
  expect(hasNoHorizontalScroll).toBe(true);
}
