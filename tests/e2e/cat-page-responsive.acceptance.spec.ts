import { expect, test, type Page } from "@playwright/test";

import { db } from "@/db/client";
import { householdMembers, invitations } from "@/db/schema";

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

    const master = page.locator('[data-paw-master="cats"]');
    const detailPanel = page.locator('[data-paw-detail-panel="cats"]');
    await expect(master).toBeVisible();
    await expect(detailPanel).toBeVisible();
    await expect(page.locator('[data-paw-detail-empty="cats"]')).toBeVisible();

    const masterBox = await master.boundingBox();
    const detailBox = await detailPanel.boundingBox();
    expect(masterBox).not.toBeNull();
    expect(detailBox).not.toBeNull();
    expect(detailBox!.x).toBeGreaterThan(masterBox!.x + masterBox!.width - 1);

    await master.getByRole("link", { name: /E2E 横屏猫 1/ }).click();
    await expect(page).toHaveURL(/catId=/);
    await expect(detailPanel.getByRole("heading", { name: "E2E 横屏猫 1" })).toBeVisible();
    await expectNoHorizontalScroll(page);
  });
});

async function registerOwner(page: Page, email: string) {
  const ownerInvitationCode = await createOwnerInvitationIfHouseholdExists();

  await page.goto("/login");
  await page.getByRole("button", { name: "注册" }).click();
  await page.getByLabel("昵称").fill("E2E Owner");
  await page.getByLabel("邮箱").fill(email);
  await page.getByLabel("密码").fill("PawStockE2E!123");
  if (ownerInvitationCode) {
    await page.getByLabel(/邀请码/).fill(ownerInvitationCode);
  }
  await page.getByRole("button", { name: "创建账户" }).click();
  await page.waitForURL("**/app", { timeout: 15_000 });
  await expect(page.getByRole("heading", { name: "今天要处理什么？" })).toBeVisible();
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

  const code = `CATOWNER${Date.now().toString(36).toUpperCase()}`.slice(0, 12);
  await db.insert(invitations).values({
    householdId: existingMember.householdId,
    code,
    role: "owner",
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    createdByUserId: existingMember.userId,
  });

  return code;
}

async function expectNoHorizontalScroll(page: Page) {
  const hasNoHorizontalScroll = await page.evaluate(() => {
    const width = window.innerWidth;
    return document.documentElement.scrollWidth <= width && document.body.scrollWidth <= width;
  });
  expect(hasNoHorizontalScroll).toBe(true);
}
