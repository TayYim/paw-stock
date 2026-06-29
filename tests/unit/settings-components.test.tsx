import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CustomFieldsEditor } from "@/components/settings/custom-fields-editor";
import { CustomFieldsSettings } from "@/components/settings/custom-fields-settings";
import { InvitationsSettings } from "@/components/settings/invitations-settings";
import { SettingsHome } from "@/components/settings/settings-home";

describe("settings authorization UI", () => {
  it("renders disabled settings entries without clickable links", () => {
    const html = renderToStaticMarkup(
      <SettingsHome
        household={{
          id: "00000000-0000-4000-8000-000000000001",
          name: "猫屋",
          timezone: "Asia/Shanghai",
          expirationWarningDays: 30,
          lowStockNotificationEnabled: true,
          expirationNotificationEnabled: true,
        }}
        availableHouseholds={[]}
        role="viewer"
        canUpdateSettings={false}
        canArchiveHousehold={false}
        currentUser={{
          name: "Viewer",
          email: "viewer@example.test",
        }}
        links={[
          {
            href: "/app/settings/invitations",
            title: "邀请码",
            body: "为新成员生成一次性邀请码。",
            enabled: false,
          },
        ]}
      />,
    );

    expect(html).toContain("aria-disabled=\"true\"");
    expect(html).toContain("邀请码");
    expect(html).not.toContain("href=\"/app/settings/invitations\"");
  });

  it("surfaces system information on the settings home", () => {
    const html = renderToStaticMarkup(
      <SettingsHome
        household={{
          id: "00000000-0000-4000-8000-000000000001",
          name: "猫屋",
          timezone: "Asia/Shanghai",
          expirationWarningDays: 30,
          lowStockNotificationEnabled: true,
          expirationNotificationEnabled: true,
        }}
        availableHouseholds={[]}
        role="owner"
        canUpdateSettings
        canArchiveHousehold
        currentUser={{
          name: "Owner",
          email: "owner@example.test",
        }}
        links={[]}
      />,
    );

    expect(html).toContain("系统信息");
    expect(html).toContain("Paw Stock");
    expect(html).toContain("PostgreSQL");
    expect(html).toContain("本地上传");
  });

  it("surfaces account status and sign out from the settings home", () => {
    const html = renderToStaticMarkup(
      <SettingsHome
        household={{
          id: "00000000-0000-4000-8000-000000000001",
          name: "猫屋",
          timezone: "Asia/Shanghai",
          expirationWarningDays: 30,
          lowStockNotificationEnabled: true,
          expirationNotificationEnabled: true,
        }}
        availableHouseholds={[]}
        role="member"
        canUpdateSettings={false}
        canArchiveHousehold={false}
        currentUser={{
          name: "Tay",
          email: "tay@example.test",
        }}
        links={[]}
      />,
    );

    expect(html).toContain("账户");
    expect(html).toContain("Tay");
    expect(html).toContain("tay@example.test");
    expect(html).toContain("直接注册会创建新的家庭空间；邀请码只用于加入已有家庭。");
    expect(html).toContain("退出登录");
  });

  it("hides admin invitation options from non-owner invitation managers", () => {
    const html = renderToStaticMarkup(
      <InvitationsSettings invitations={[]} canCreate canCreateAdmin={false} now={new Date()} />,
    );

    expect(html).toContain("成员");
    expect(html).toContain("只读");
    expect(html).not.toContain('option value="admin"');
  });

  it("renders copy controls for active invitation codes", () => {
    const html = renderToStaticMarkup(
      <InvitationsSettings
        invitations={[
          {
            id: "00000000-0000-4000-8000-000000000001",
            code: "JOIN-1234",
            role: "member",
            expiresAt: new Date("2026-06-08T00:00:00.000Z"),
            usedAt: null,
            createdAt: new Date("2026-06-01T00:00:00.000Z"),
            createdByName: "Tay",
            createdByEmail: "tay@example.test",
          },
        ]}
        canCreate
        canCreateAdmin
        now={new Date("2026-06-01T00:00:00.000Z")}
      />,
    );

    expect(html).toContain("JOIN-1234");
    expect(html).toContain("复制邀请码");
  });

  it("allows decimal input for number custom fields", () => {
    const html = renderToStaticMarkup(
      <CustomFieldsEditor
        definitions={[
          {
            key: "price",
            label: "单价",
            fieldType: "number",
            options: null,
            required: false,
            active: true,
          },
        ]}
      />,
    );

    expect(html).toContain('type="number"');
    expect(html).toContain('step="any"');
  });

  it("uses configured min max and step for rating custom fields", () => {
    const html = renderToStaticMarkup(
      <CustomFieldsEditor
        definitions={[
          {
            key: "palatability",
            label: "适口性",
            fieldType: "rating",
            options: { min: 0, max: 10, step: 0.5 },
            required: false,
            active: true,
          },
        ]}
      />,
    );

    expect(html).toContain('min="0"');
    expect(html).toContain('max="10"');
    expect(html).toContain('step="0.5"');
  });

  it("exposes rating option controls in custom field settings", () => {
    const html = renderToStaticMarkup(<CustomFieldsSettings customFields={[]} canManage />);

    expect(html).toContain("评分最小值");
    expect(html).toContain("评分最大值");
    expect(html).toContain("评分步长");
  });
});
