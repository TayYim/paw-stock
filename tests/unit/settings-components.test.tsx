import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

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

  it("hides admin invitation options from non-owner invitation managers", () => {
    const html = renderToStaticMarkup(
      <InvitationsSettings invitations={[]} canCreate canCreateAdmin={false} now={new Date()} />,
    );

    expect(html).toContain("成员");
    expect(html).toContain("只读");
    expect(html).not.toContain("管理员");
  });
});
