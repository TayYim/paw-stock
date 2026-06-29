import { readFileSync } from "node:fs";

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  ExpirationBadge as InventoryExpirationBadge,
  LowStockBadge as InventoryLowStockBadge,
  RoleBadge,
} from "@/components/inventory/status-badges";
import { MaterialSymbol, PAW_MATERIAL_SYMBOLS } from "@/components/ui/material-symbol";

describe("Paw visual design system", () => {
  it("defines exact Paw Stock token values in global CSS", () => {
    const css = readFileSync("src/app/globals.css", "utf8");

    for (const token of [
      "--paw-primary: #FF9559",
      "--paw-primary-deep: #EC6F2C",
      "--paw-tint: #FFE9D8",
      "--paw-canvas: #FFF6EE",
      "--paw-card: #FFFFFF",
      "--paw-border: #F4E5D6",
      "--paw-ink: #43352B",
      "--paw-muted: #7A695B",
      "--paw-faint: #A8917F",
      "--paw-peach: #FFB088",
      "--paw-amber: #E2A60E",
      "--paw-red: #C53A30",
      "--paw-success-bg: #E2F3E5",
      "--paw-success-text: #2E7D4F",
      "--paw-role-blue-bg: #E2ECFF",
      "--paw-role-blue-text: #3A66B0",
      "--paw-viewer-bg: #EFE7DE",
      "--paw-viewer-text: #8A7766",
      "radial-gradient(120% 120% at 80% 0%, #FCEEDF 0%, #F4DEC9 55%, #EFD3BB 100%)",
      "--paw-card-radius: 20px",
      "--paw-button-radius: 16px",
      "--paw-pill-radius: 999px",
      "0 6px 18px rgba(214, 140, 84, 0.08)",
      "0 12px 24px rgba(255, 138, 76, 0.32)",
    ]) {
      expect(css).toContain(token);
    }
  });

  it("loads the approved Chinese and rounded display font contract", () => {
    const layout = readFileSync("src/app/layout.tsx", "utf8");
    const css = readFileSync("src/app/globals.css", "utf8");

    expect(layout).toContain("Noto_Sans_SC");
    expect(layout).toContain("Nunito");
    expect(layout).toContain('themeColor: "#FF9559"');
    expect(css).toContain("font-family: 'Material Symbols Rounded'");
    expect(css).toContain("src: url('/fonts/material-symbols-rounded.ttf') format('truetype')");
    expect(css).toContain("--font-sans: var(--font-noto-sans-sc)");
    expect(css).toContain("--font-rounded: var(--font-nunito)");
    expect(css).toContain("font-family: var(--font-noto-sans-sc)");
    expect(css).toContain("font-feature-settings: 'liga'");
  });

  it("renders exact semantic badge variants", () => {
    const renderTone = (tone: React.ComponentProps<typeof Badge>["tone"], label: string) =>
      renderToStaticMarkup(<Badge tone={tone}>{label}</Badge>);

    expect(renderTone("normal", "正常")).toContain("background:#E2F3E5;color:#2E7D4F");
    expect(renderTone("lowStock", "低库存")).toContain("background:#FFE9D8;color:#C2591C");
    expect(renderTone("outOfStock", "缺货")).toContain("background:#FFE9D8;color:#C2591C");
    expect(renderTone("expiring", "临期")).toContain("background:#FFF0C9;color:#A9790B");
    expect(renderTone("expired", "已过期")).toContain("background:#FBDADA;color:#C53A30");
    expect(renderTone("critical", "严重 · 高")).toContain("background:#FBDADA;color:#C53A30");
    expect(renderTone("admin", "管理员")).toContain("background:#E2ECFF;color:#3A66B0");
    expect(renderTone("viewer", "只读")).toContain("background:#EFE7DE;color:#8A7766");
  });

  it("uses Material Symbols fill states for active and inactive icons", () => {
    const active = renderToStaticMarkup(<MaterialSymbol icon="home" fill />);
    const inactive = renderToStaticMarkup(<MaterialSymbol icon="home" />);

    expect(active).toContain("font-variation-settings");
    expect(active).toContain("&#x27;FILL&#x27; 1");
    expect(inactive).toContain("&#x27;FILL&#x27; 0");
  });

  it("exports the required Material Symbols vocabulary for all redesign surfaces", () => {
    expect(PAW_MATERIAL_SYMBOLS).toMatchObject({
      logo: "pets",
      navHome: "home",
      navInventory: "inventory_2",
      navInbound: "add_circle",
      navConsume: "restaurant",
      navCats: "pets",
      expiring: "schedule",
      shopping: "shopping_cart",
      notifications: "notifications",
      settings: "settings",
      scanner: "qr_code_scanner",
      consume: "restaurant",
      edit: "edit",
      delete: "delete",
      calendar: "calendar_month",
      location: "location_on",
      category: "category",
      favorite: "favorite",
      weight: "monitor_weight",
      vaccine: "vaccines",
      medical: "medical_services",
      event: "event_note",
      members: "group",
      invitations: "person_add",
      customFields: "tune",
      export: "download",
      error: "error",
      search: "search",
      sick: "sick",
      hydration: "water_drop",
      medication: "medication",
      hospital: "local_hospital",
      monitoring: "monitoring",
      blocked: "block",
      copy: "content_copy",
      lotOpen: "lock_open",
      back: "arrow_back",
      next: "chevron_right",
      close: "close",
      confirmed: "check_circle",
      star: "star",
      save: "save",
    });

    for (const icon of Object.values(PAW_MATERIAL_SYMBOLS)) {
      expect(renderToStaticMarkup(<MaterialSymbol icon={icon} />)).toContain(`>${icon}<`);
    }
  });

  it("uses Paw card and primary button geometry", () => {
    const html = renderToStaticMarkup(
      <>
        <Card>卡片</Card>
        <ButtonLink href="/app/inbound">入库</ButtonLink>
      </>,
    );

    expect(html).toContain("paw-card");
    expect(html).toContain("paw-button-primary");
  });

  it("maps inventory status badges to exact Paw token pairs", () => {
    expect(renderToStaticMarkup(<InventoryLowStockBadge reason="low_stock" />)).toContain(
      "background:#FFE9D8;color:#C2591C",
    );
    expect(renderToStaticMarkup(<InventoryLowStockBadge reason="out_of_stock" />)).toContain(
      "background:#FFE9D8;color:#C2591C",
    );
    expect(renderToStaticMarkup(<InventoryExpirationBadge status="expiring" daysUntilExpiration={15} />)).toContain(
      "background:#FFF0C9;color:#A9790B",
    );
    expect(renderToStaticMarkup(<InventoryExpirationBadge status="expired" daysUntilExpiration={-1} />)).toContain(
      "background:#FBDADA;color:#C53A30",
    );
    expect(renderToStaticMarkup(<RoleBadge role="admin" />)).toContain(
      "background:#E2ECFF;color:#3A66B0",
    );
    expect(renderToStaticMarkup(<RoleBadge role="viewer" />)).toContain(
      "background:#EFE7DE;color:#8A7766",
    );
  });
});
