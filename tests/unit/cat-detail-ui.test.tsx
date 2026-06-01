import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CatDetail } from "@/components/cats/cat-detail";

describe("cat detail UI localization", () => {
  it("uses health-event custom field labels instead of stored field keys", () => {
    const html = renderToStaticMarkup(
      <CatDetail
        cat={{
          id: "cat-1",
          name: "年糕",
          photoPath: null,
          birthDate: null,
          sex: "unknown",
          neutered: null,
          weightKg: null,
          currentStatus: "watch",
          medicalSummary: null,
          notes: null,
          customFields: {},
          deletedAt: null,
        }}
        preferences={[]}
        healthEvents={[
          {
            id: "health-1",
            eventType: "appetite_loss",
            severity: "high",
            occurredAt: new Date("2026-06-01T01:30:00.000Z"),
            relatedItemName: null,
            title: "食欲下降",
            description: "处方罐摄入减少。",
            treatment: null,
            vetVisited: false,
            customFields: { duration_hours: 18 },
          },
        ]}
        movements={[]}
        customFields={[]}
        healthCustomFields={[
          {
            key: "duration_hours",
            label: "持续小时数",
          },
        ]}
        canUpdate={false}
        canDelete={false}
        canManagePreferences={false}
        canManageHealth={false}
        canCreateHealth={false}
      />,
    );

    expect(html).toContain("严重");
    expect(html).toContain("持续小时数");
    expect(html).not.toContain("duration_hours");
    expect(html).not.toContain("high");
  });
});
