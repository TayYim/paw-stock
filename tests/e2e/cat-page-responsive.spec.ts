import { expect, test, type Page } from "@playwright/test";

test.use({
  hasTouch: false,
  isMobile: false,
  viewport: { width: 1180, height: 820 },
});

test.describe("Paw Stock cats responsive layout", () => {
  test("uses the landscape width for the cats list instead of the phone layout", async ({ page }) => {
    const ownerEmail = `cat-layout-${Date.now()}@example.test`;
    await registerOwner(page, ownerEmail);

    for (const name of ["E2E 横屏猫 1", "E2E 横屏猫 2", "E2E 横屏猫 3"]) {
      await page.goto("/app/cats/new");
      await page.getByLabel(/猫咪名字/).fill(name);
      await page.getByRole("button", { name: "创建猫咪档案" }).click();
      await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    }

    await page.goto("/app/cats");
    await expect(page.getByRole("heading", { level: 1, name: "猫咪" })).toBeVisible();
    await expectNoHorizontalScroll(page);

    const mainWidth = await page.locator("#main-content").evaluate((element) => {
      return element.getBoundingClientRect().width;
    });
    expect(mainWidth).toBeGreaterThan(900);

    const searchInputBox = await page.getByLabel("搜索猫咪").boundingBox();
    const firstCatBox = await page.getByRole("link", { name: /E2E 横屏猫 1/ }).boundingBox();
    const secondCatBox = await page.getByRole("link", { name: /E2E 横屏猫 2/ }).boundingBox();

    expect(searchInputBox).not.toBeNull();
    expect(firstCatBox).not.toBeNull();
    expect(secondCatBox).not.toBeNull();
    expect(firstCatBox!.x).toBeGreaterThan(searchInputBox!.x + searchInputBox!.width);
    expect(Math.abs(firstCatBox!.y - secondCatBox!.y)).toBeLessThan(8);
  });
});

async function registerOwner(page: Page, email: string) {
  await page.goto("/login");
  await page.getByRole("button", { name: "注册" }).click();
  await page.getByLabel("昵称").fill("E2E Owner");
  await page.getByLabel("邮箱").fill(email);
  await page.getByLabel("密码").fill("PawStockE2E!123");
  await page.getByRole("button", { name: "创建账户" }).click();
  await page.waitForURL("**/app", { timeout: 15_000 });
  await expect(page.getByRole("heading", { name: "今天要处理什么？" })).toBeVisible();
}

async function expectNoHorizontalScroll(page: Page) {
  const hasNoHorizontalScroll = await page.evaluate(() => {
    const width = window.innerWidth;
    return document.documentElement.scrollWidth <= width && document.body.scrollWidth <= width;
  });
  expect(hasNoHorizontalScroll).toBe(true);
}
