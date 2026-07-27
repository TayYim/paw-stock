# Paw Stock Claude Design Handoff Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Re-implement the Claude Design Paw Stock handoff with exact Paw visual tokens, responsive phone/iPad shell, iPad master-detail inventory/cats, required overlays, and acceptance-grade tests/visual QA.

**Architecture:** Keep server data/session ownership in App Router server components and server actions. Add a centralized Paw visual system in `src/components/ui/*` and `src/app/globals.css`, then retheme existing route surfaces instead of rewriting business logic. Split-pane inventory/cats reuse extracted detail content components and URL search params rather than client-only hidden state.

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind CSS 4, Vitest, Playwright, Drizzle, Better Auth, Decimal.js, Material Symbols Rounded.

---

## Baseline

Before implementation, this branch has:

- `CI=true pnpm test`: 50 files, 176 tests passed.
- `CI=true pnpm lint`: passed.
- `CI=true pnpm typecheck`: passed.
- `pnpm-workspace.yaml` changed to approve existing build dependencies (`esbuild`, `sharp`, `unrs-resolver`) so pnpm 11 can run the declared project commands noninteractively.

## File Structure

- Modify: `src/app/layout.tsx` for Noto Sans SC, Nunito, Material Symbols, theme color.
- Modify: `src/app/globals.css` for Paw tokens, utility classes, animation, focus color, page background.
- Modify: `src/components/ui/badge.tsx`, `button.tsx`, `card.tsx`, `form.tsx`, `empty-state.tsx`.
- Create: `src/components/ui/material-symbol.tsx`.
- Modify: `src/components/layout/app-shell.tsx`, `bottom-nav.tsx`.
- Create: `src/components/layout/sidebar-nav.tsx`, `src/components/layout/shell-badge-client.tsx`.
- Create: `src/server/queries/shell.ts`.
- Create: `src/app/api/notifications/unread/route.ts`.
- Modify: `src/app/app/page.tsx`, `src/app/login/login-client.tsx`.
- Modify: inventory route/components: `src/app/app/inventory/page.tsx`, `src/app/app/items/[id]/page.tsx`, `src/components/inventory/*`.
- Modify: cat route/components: `src/app/app/cats/page.tsx`, `src/app/app/cats/[id]/page.tsx`, `src/components/cats/*`.
- Modify: form/admin surfaces under `src/app/app/inbound`, `consume`, `health`, `preferences`, `settings`, `src/components/settings/*`, `src/components/notifications/*`, `src/components/shopping/*`.
- Modify: `playwright.config.ts`, add `tests/e2e/paw-stock.visual.spec.ts`.
- Add/modify tests under `tests/unit`, `tests/integration`, and `tests/e2e`.

## Task 1: Paw Tokens, Fonts, Icons, And Primitive Tests

**Files:**
- Modify: `src/app/layout.tsx`
- Modify: `src/app/globals.css`
- Modify: `src/components/ui/badge.tsx`
- Modify: `src/components/ui/button.tsx`
- Modify: `src/components/ui/card.tsx`
- Create: `src/components/ui/material-symbol.tsx`
- Test: `tests/unit/paw-design-system.test.tsx`
- Test: `tests/unit/interactive-contrast.test.tsx`

- [ ] **Step 1: Write failing design-system tests**

Create `tests/unit/paw-design-system.test.tsx` with static-render and CSS assertions:

```tsx
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
    expect(layout).toContain("themeColor: \"#FF9559\"");
    expect(css).toContain("Material+Symbols+Rounded");
    expect(css).toContain("--font-sans: var(--font-noto-sans-sc)");
    expect(css).toContain("--font-rounded: var(--font-nunito)");
    expect(css).toContain("font-family: var(--font-noto-sans-sc)");
    expect(css).toContain("font-family: 'Material Symbols Rounded'");
  });

  it("renders exact semantic badge variants", () => {
    const html = renderToStaticMarkup(
      <>
        <Badge tone="normal">正常</Badge>
        <Badge tone="lowStock">低库存</Badge>
        <Badge tone="outOfStock">缺货</Badge>
        <Badge tone="expiring">临期</Badge>
        <Badge tone="expired">已过期</Badge>
        <Badge tone="critical">严重 · 高</Badge>
        <Badge tone="admin">管理员</Badge>
        <Badge tone="viewer">只读</Badge>
      </>,
    );

    expect(html).toContain("background:#E2F3E5;color:#2E7D4F");
    expect(html).toContain("background:#FFE9D8;color:#C2591C");
    expect(html).toContain("background:#FFF0C9;color:#A9790B");
    expect(html).toContain("background:#FBDADA;color:#C53A30");
    expect(html).toContain("background:#E2ECFF;color:#3A66B0");
    expect(html).toContain("background:#EFE7DE;color:#8A7766");
  });

  it("uses Material Symbols fill states for active and inactive icons", () => {
    const active = renderToStaticMarkup(<MaterialSymbol icon="home" fill />);
    const inactive = renderToStaticMarkup(<MaterialSymbol icon="home" />);

    expect(active).toContain("font-variation-settings");
    expect(active).toContain("'FILL' 1");
    expect(inactive).toContain("'FILL' 0");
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
});
```

- [ ] **Step 2: Verify tests fail for missing Paw tokens/components**

Run:

```bash
CI=true pnpm test tests/unit/paw-design-system.test.tsx
```

Expected: fail because `MaterialSymbol`, new badge tones, and Paw token classes are not implemented yet.

- [ ] **Step 3: Implement tokens, fonts, MaterialSymbol, and primitive variants**

Implementation requirements:
- Replace Geist font setup in `src/app/layout.tsx` with `Noto_Sans_SC` and `Nunito`, and load the Material Symbols Rounded stylesheet from `src/app/globals.css` to avoid Next custom-font link warnings.
- Set `viewport.themeColor` to `#FF9559`.
- Add CSS variables and utilities from the approved design to `src/app/globals.css`.
- Export `PAW_MATERIAL_SYMBOLS` from `src/components/ui/material-symbol.tsx` as the single icon-name vocabulary for nav, dashboard, inventory controls, cat/health surfaces, settings, and detail controls. Components should consume names from this map where practical so tests can pin the accepted Material Symbols contract.
- Implement `MaterialSymbol` as a small server-safe component:

```tsx
export function MaterialSymbol({
  icon,
  fill = false,
  className,
}: {
  icon: string;
  fill?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn("paw-ms", className)}
      style={{ fontVariationSettings: `'FILL' ${fill ? 1 : 0}, 'wght' 400, 'GRAD' 0, 'opsz' 24` }}
      aria-hidden="true"
    >
      {icon}
    </span>
  );
}
```

- Extend `Badge` to accept Paw tones while keeping compatibility aliases used by current code.
- Retheme button/card primitives to Paw classes and exact radius/shadow.
- Update `tests/unit/interactive-contrast.test.tsx` in this same TDD slice so it expects Paw active nav colors (`paw-nav-active` or `bg-[var(--paw-tint)]`, `text-[var(--paw-primary-deep)]`) and Paw focus outline `#EC6F2C`, replacing old `bg-sky-50`, `text-sky-700`, and `#2563eb` assertions.

- [ ] **Step 4: Verify green**

Run:

```bash
CI=true pnpm test tests/unit/paw-design-system.test.tsx tests/unit/interactive-contrast.test.tsx
CI=true pnpm lint
CI=true pnpm typecheck
```

Expected: all pass.

## Task 2: Server-Owned Shell Data, Responsive Shell, Sidebar, Bottom Tabs

**Files:**
- Create: `src/server/queries/shell.ts`
- Create: `src/app/api/notifications/unread/route.ts`
- Modify: `src/app/app/layout.tsx`
- Modify: `src/components/layout/app-shell.tsx`
- Modify: `src/components/layout/bottom-nav.tsx`
- Create: `src/components/layout/sidebar-nav.tsx`
- Create: `src/components/layout/shell-badge-client.tsx`
- Test: `tests/unit/app-shell-ui.test.tsx`
- Test: `tests/unit/notifications-unread-route.test.ts`

- [ ] **Step 1: Write failing shell UI tests**

Create `tests/unit/app-shell-ui.test.tsx` using `renderToStaticMarkup` and `usePathname` mocking. Assert:
- shell contains phone header text and `只读` viewer badge;
- bottom nav has the five fixed labels 首页/库存/入库/消耗/猫咪 even for viewer;
- sidebar contains nine nav labels and `data-paw-shell="sidebar"`;
- active nav renders Material Symbols fill state and Paw tint class.
- exported nav/icon config maps exact Material Symbols names:
  - main nav: `home`, `inventory_2`, `add_circle`, `restaurant`, `pets`;
  - sidebar extras: `schedule`, `shopping_cart`, `notifications`, `settings`;
  - header actions: `notifications`, `settings`.

- [ ] **Step 2: Write failing unread API/query tests**

Create `tests/unit/notifications-unread-route.test.ts` as a PGlite-backed test. Assert unread count is filtered by `householdId`, current `userId` or `NULL`, and unread `readAt`.

- [ ] **Step 3: Verify red**

Run:

```bash
CI=true pnpm test tests/unit/app-shell-ui.test.tsx tests/unit/notifications-unread-route.test.ts
```

Expected: fail because sidebar, shell data query, and API route do not exist.

- [ ] **Step 4: Implement shell data and responsive shell**

Implementation requirements:
- `getShellData(context)` returns unread notification count and shopping needed count using session-derived household/user only.
- `GET /api/notifications/unread` returns `{ unread: number }`.
- `AppShell` takes `{ context, shellData, children }`.
- Update the server callsite in `src/app/app/layout.tsx` to pass `shellData`.
- Update existing `tests/unit/interactive-contrast.test.tsx` `AppShell` render helper to pass a minimal `shellData` object, for example `{ unreadNotifications: 0, shoppingNeeded: 0 }`.
- Phone/intermediate layout uses header + bottom tabs; iPad `lg` layout uses 236px sidebar and no bottom tab.
- Viewer nav entries remain visible; write controls are hidden on pages, not removed from nav.

- [ ] **Step 5: Verify green**

Run:

```bash
CI=true pnpm test tests/unit/app-shell-ui.test.tsx tests/unit/notifications-unread-route.test.ts tests/unit/interactive-contrast.test.tsx
CI=true pnpm lint
CI=true pnpm typecheck
```

Expected: all pass.

## Task 3: Playwright Visual Harness And Red Master-Detail Tests

**Files:**
- Modify: `playwright.config.ts`
- Create: `tests/e2e/paw-stock.visual.spec.ts`
- Modify: `tests/e2e/paw-stock.acceptance.spec.ts` only if helper extraction is needed.

- [ ] **Step 1: Add failing Playwright visual tests**

Create `tests/e2e/paw-stock.visual.spec.ts`. Use UI signup/data creation patterns from `paw-stock.acceptance.spec.ts`, but keep the test narrow. It must include:
- phone project at `390x812` validates bottom tabs visible and no horizontal overflow;
- iPad project at `1024x768` validates sidebar visible, bottom nav hidden;
- computed typography validates `body` uses `Noto Sans SC` and rounded display/headline elements use `Nunito`; `.paw-ms` validates `Material Symbols Rounded`;
- inventory iPad empty detail pane, selection updates URL `itemId`, back clears/restores URL behavior;
- cats iPad empty detail pane, selection updates URL `catId`;
- iPad master panel geometry: inventory/cats master panel width is between 400 and 412 px at a 1024px viewport, detail panel consumes remaining width, divider color is `#F1DECB`, and list/detail panels scroll independently without body horizontal overflow;
- all tappable nav/action controls checked for width/height at least 44px.
- Material Symbols mapping appears in rendered nav/buttons for the surfaces exercised.

- [ ] **Step 2: Add Playwright projects**

Modify `playwright.config.ts` to add:
- `phone-visual` viewport `390x812`;
- `ipad-visual` viewport `1024x768`;
- keep existing `mobile-chrome` broad acceptance project unchanged.

- [ ] **Step 3: Verify red before master-detail implementation**

Run both visual projects through the repo e2e script so `tests/e2e/setup-postgres.ts` prepares the database:

```bash
PAW_STOCK_E2E_DATABASE_URL=${PAW_STOCK_E2E_DATABASE_URL:-postgres://pawstock:change-me-before-docker-use@localhost:5432/pawstock_e2e} pnpm test:e2e tests/e2e/paw-stock.visual.spec.ts --project=phone-visual --project=ipad-visual
```

Expected: fail on sidebar/master-detail assertions because implementation is not present. Phone bottom-nav assertions may already pass or fail depending on Task 2 state, but the combined command must execute both projects.

- [ ] **Step 4: Green checkpoint after shell/master-detail implementation**

After Tasks 2, 5, and 6 implement the required shell and split panes, rerun:

```bash
PAW_STOCK_E2E_DATABASE_URL=${PAW_STOCK_E2E_DATABASE_URL:-postgres://pawstock:change-me-before-docker-use@localhost:5432/pawstock_e2e} pnpm test:e2e tests/e2e/paw-stock.visual.spec.ts --project=phone-visual --project=ipad-visual
```

Expected: phone and iPad visual harness tests pass before moving to final all-screen visual QA.

## Task 4: Dashboard And Login Retheme

**Files:**
- Modify: `src/app/app/page.tsx`
- Modify: `src/app/login/login-client.tsx`
- Modify: `tests/unit/dashboard-ui.test.tsx`
- Add: `tests/unit/login-ui.test.tsx`

- [ ] **Step 1: Write/update failing UI tests**

Update dashboard tests to expect:
- `paw-dashboard-hero`;
- orange gradient `#FFB983` / `#FF8E54`;
- Material Symbols quick action icons;
- no slate/zinc color classes on dashboard cards.

Add login static/component tests for:
- `Paw Stock`;
- login/register tabs;
- warm canvas/card classes;
- primary button glow class.
- Material Symbols `pets` logo mark.

- [ ] **Step 2: Verify red**

Run:

```bash
CI=true pnpm test tests/unit/dashboard-ui.test.tsx tests/unit/login-ui.test.tsx
```

Expected: fail on missing Paw classes/Material Symbols.

- [ ] **Step 3: Implement dashboard and login styling**

Implementation requirements:
- Preserve dashboard data query and role gating.
- Use Paw hero, metric cards, quick action tiles, cat cards, recent movement cards.
- Use Simplified Chinese copy only.
- Login/register remains functional with existing auth client.

- [ ] **Step 4: Verify green**

Run:

```bash
CI=true pnpm test tests/unit/dashboard-ui.test.tsx tests/unit/login-ui.test.tsx
CI=true pnpm lint
CI=true pnpm typecheck
```

## Task 5: Inventory Detail Extraction And iPad Master-Detail

**Files:**
- Modify: `src/app/app/inventory/page.tsx`
- Modify: `src/app/app/items/[id]/page.tsx`
- Modify: `src/components/inventory/inventory-cards.tsx`
- Modify: `src/components/inventory/page-shell.tsx`
- Create: `src/components/inventory/item-detail-content.tsx`
- Modify: `src/server/queries/inventory.ts` to expose a list-page selected detail loader helper.
- Test: `tests/unit/inventory-master-detail.test.tsx`
- Test: `tests/unit/inventory-form-ui.test.tsx` if detail actions affect forms.

- [ ] **Step 1: Write failing inventory master-detail tests**

Test static render of inventory page with mocked `getInventoryPageData`, `getItemDetailPageData`, and `searchParams.itemId`. Assert:
- list panel has `data-paw-master-panel="inventory"`;
- right pane has `data-paw-detail-panel="item"`;
- empty pane text `选择左侧物品查看库存批次、流水与偏好`;
- selected item link includes `?itemId=...` plus existing filters.
- iPad layout class or data attributes declare master width `400-412px`, detail `flex-1`, beige divider `#F1DECB`, and independent panel scrolling.

- [ ] **Step 2: Verify red**

Run:

```bash
CI=true pnpm test tests/unit/inventory-master-detail.test.tsx
```

Expected: fail because split-pane markup/extracted content do not exist.

- [ ] **Step 3: Extract `ItemDetailContent`**

Move the content inside `src/app/app/items/[id]/page.tsx` into `src/components/inventory/item-detail-content.tsx`:
- props: `item`, `permissions`, `customFields`, `message?`, `backHref?`;
- no data fetching inside the component;
- direct route page keeps `notFound()` behavior and passes loaded data to the component.

- [ ] **Step 4: Implement inventory split pane**

Implementation requirements:
- `/app/inventory` reads `itemId` in `searchParams`.
- On iPad CSS breakpoint, list and detail render side-by-side.
- On phone, item cards still navigate to `/app/items/[id]`.
- Filter forms preserve selected id if item remains visible; stale selected id clears.

- [ ] **Step 5: Verify green**

Run:

```bash
CI=true pnpm test tests/unit/inventory-master-detail.test.tsx tests/unit/inventory-models.test.ts tests/unit/inventory-filters.test.ts
CI=true pnpm lint
CI=true pnpm typecheck
```

## Task 6: Cats Detail Extraction And iPad Master-Detail

**Files:**
- Modify: `src/app/app/cats/page.tsx`
- Modify: `src/app/app/cats/[id]/page.tsx`
- Modify: `src/components/cats/cat-list.tsx`
- Create: `src/components/cats/cat-detail-content.tsx`
- Modify: `src/server/queries/cats.ts` to expose a list-page selected cat detail loader helper.
- Test: `tests/unit/cat-master-detail.test.tsx`
- Test: `tests/unit/cat-detail-ui.test.tsx`

- [ ] **Step 1: Write failing cat master-detail tests**

Assert:
- list panel has `data-paw-master-panel="cats"`;
- empty pane text `选择左侧猫咪查看档案、健康时间线与偏好`;
- selected cat renders detail in same page for `?catId=...`;
- phone link remains `/app/cats/[id]`.
- iPad layout class or data attributes declare master width `400-412px`, detail `flex-1`, beige divider `#F1DECB`, and independent panel scrolling.

- [ ] **Step 2: Verify red**

Run:

```bash
CI=true pnpm test tests/unit/cat-master-detail.test.tsx
```

- [ ] **Step 3: Extract `CatDetailContent` and implement split pane**

Keep `getCatDetailPageData` server-owned. Share presentation between direct detail route and split pane. Preserve existing preference/health action visibility by role.

- [ ] **Step 4: Verify green**

Run:

```bash
CI=true pnpm test tests/unit/cat-master-detail.test.tsx tests/unit/cat-page.test.ts tests/unit/cat-detail-ui.test.tsx
CI=true pnpm lint
CI=true pnpm typecheck
```

## Task 7: Required Overlays And Transactional Surface Retheme

**Files:**
- Modify: `src/components/inventory/barcode-lookup.tsx`
- Modify: `src/components/inventory/barcode-bind-form.tsx`
- Modify: `src/components/inventory/inventory-cards.tsx`
- Modify: `src/components/inventory/inventory-forms.tsx`
- Modify: `src/components/cats/preference-form.tsx`
- Modify: `src/components/items/item-forms.tsx`
- Modify: `src/components/health/health-event-form.tsx`
- Create: `src/components/ui/bottom-sheet.tsx`
- Create: `src/components/ui/scan-overlay.tsx`
- Test: `tests/unit/overlay-ui.test.tsx`
- Test: existing form UI tests.

- [ ] **Step 1: Write failing overlay tests**

Assert:
- scan overlay renders full-screen scrim, close button, scanner frame, and `对准条码 / 二维码`;
- scan overlay exposes ESC dismissal behavior through an `onKeyDown` or dialog interaction test, uses scanner frame dimensions `240px`, and includes orange bracket/scan-line classes tied to `#FF9559`;
- lot actions render bottom sheets for 开封/调整/丢弃 with required copy and reason input;
- lot adjustment/discard sheets block confirm when reason is empty and keep cancel/confirm controls at least 44px tall;
- preference route renders sheet anatomy and rating/tag controls;
- bottom sheets render handle width `44px`, handle height `5px`, surface `#FFF8F1`, radius `26px 26px 0 0`, and backdrop `rgba(40, 28, 18, 0.42)`;
- forms use Paw field classes and primary button glow.

- [ ] **Step 2: Verify red**

Run:

```bash
CI=true pnpm test tests/unit/overlay-ui.test.tsx tests/unit/inventory-form-ui.test.tsx
```

- [ ] **Step 3: Implement reusable overlays and rethemed forms**

Implementation requirements:
- Keep server action names and payloads stable.
- Add client state only to open/close sheets and enforce required reason before submit.
- Preserve read-only guards for viewer routes.
- Consume insufficient-stock error remains `当前仅剩 X`.
- Inbound success shows 继续入库 / 查看库存 / 返回首页.

- [ ] **Step 4: Verify green**

Run:

```bash
CI=true pnpm test tests/unit/overlay-ui.test.tsx tests/unit/inventory-form-ui.test.tsx tests/integration/consume-action-fefo.test.ts
CI=true pnpm lint
CI=true pnpm typecheck
```

## Task 8: Business Acceptance Gaps

**Files:**
- Modify: `tests/integration/consume-action-fefo.test.ts`
- Add/modify: `tests/integration/server-action-household-boundary.test.ts`
- Add/modify: `tests/integration/inventory-alert-pages.test.ts`
- Add/modify: `tests/unit/timezone-defaults.test.ts`
- Modify production code only if red tests prove a gap.

- [ ] **Step 1: Write failing tests for server-action spoofing and rollback**

Tests must cover forged/cross-household:
- `householdId`;
- `itemId`;
- `catId`;
- `lotId`;
- `shoppingListItemId`.

Add rollback test for FEFO transaction where the second lot update or movement insert fails and no partial stock deduction remains.

- [ ] **Step 2: Verify red or confirm existing protection**

Run:

```bash
CI=true pnpm test tests/integration/server-action-household-boundary.test.ts tests/integration/consume-action-fefo.test.ts
```

Expected: new tests must fail before the production fix. If an initial assertion passes because existing code already protects it, mutate the fixture so the test would have failed against a cross-household or partial-write implementation.

- [ ] **Step 3: Implement minimal server fixes required by the red tests**

Keep all mutations inside existing server-action transaction boundaries and derive household from `requireUserContext`.

- [ ] **Step 4: Verify green**

Run:

```bash
CI=true pnpm test tests/integration/server-action-household-boundary.test.ts tests/integration/consume-action-fefo.test.ts tests/unit/timezone-defaults.test.ts
```

## Task 9: Notifications, Settings, Shopping, Admin Surfaces, No-English Scan

**Files:**
- Modify: `src/components/notifications/notification-list.tsx`
- Modify: `src/components/settings/app-ui.tsx`
- Modify: `src/components/settings/settings-home.tsx`
- Modify: `src/components/settings/members-settings.tsx`
- Modify: `src/components/settings/invitations-settings.tsx`
- Modify: `src/components/settings/custom-fields-editor.tsx`
- Modify: `src/components/settings/custom-fields-settings.tsx`
- Modify: `src/components/shopping/shopping-list.tsx`
- Test: `tests/unit/settings-components.test.tsx`
- Test: `tests/unit/notification-worker-generation.test.ts`
- Add: `tests/unit/no-visible-english.test.tsx`

- [ ] **Step 1: Write/update failing admin surface tests**

Add assertions that settings/shopping/notifications use Paw card/pill classes and no slate/zinc classes on primary surfaces.

Create no-visible-English scan for the static route/component render set with allowlist:
`Paw Stock`, email addresses, URLs, barcode strings, known brand names, `PostgreSQL`, `JSON`, `CSV`, `FEFO`, `PWA`, `API`.

Add route-specific static tests or e2e assertions for every route in the 16-screen matrix not already covered by Tasks 4-7:
- `/app/items/new`;
- `/app/items/[id]/edit`;
- `/app/inventory/expiring`;
- `/app/inventory/low-stock`;
- `/app/shopping`;
- `/app/health/new`;
- `/app/health/[id]/edit`;
- `/app/preferences/new`;
- `/app/settings/members`;
- `/app/settings/invitations`;
- `/app/settings/custom-fields`.

Each route assertion must check Paw card/form classes, no horizontal overflow in Playwright when rendered visually, and no visible English outside the allowlist.

- [ ] **Step 2: Verify red**

Run:

```bash
CI=true pnpm test tests/unit/settings-components.test.tsx tests/unit/no-visible-english.test.tsx
```

- [ ] **Step 3: Retheme admin surfaces**

Map `settings/app-ui.tsx` primitives onto shared `src/components/ui/*` primitives. Preserve disabled links, invitation permission behavior, custom-field validation, and export/settings copy.

- [ ] **Step 4: Verify green**

Run:

```bash
CI=true pnpm test tests/unit/settings-components.test.tsx tests/unit/no-visible-english.test.tsx tests/unit/notification-worker-generation.test.ts
CI=true pnpm lint
CI=true pnpm typecheck
```

## Task 10: Multi-Viewport E2E And Visual QA

**Files:**
- Modify: `tests/e2e/paw-stock.visual.spec.ts`
- Save temporary screenshot output paths under `/tmp`, not the repo.

- [ ] **Step 1: Run focused visual E2E**

Run:

```bash
PAW_STOCK_E2E_DATABASE_URL=${PAW_STOCK_E2E_DATABASE_URL:-postgres://pawstock:change-me-before-docker-use@localhost:5432/pawstock_e2e} pnpm test:e2e tests/e2e/paw-stock.visual.spec.ts --project=phone-visual --project=ipad-visual
```

Expected: all pass after Tasks 1-9.

- [ ] **Step 2: Run broad acceptance E2E**

Run:

```bash
pnpm test:e2e
```

Expected: existing mobile acceptance smoke passes.

- [ ] **Step 3: Browser visual QA**

Start local server:

```bash
DATABASE_URL=${PAW_STOCK_E2E_DATABASE_URL:-postgres://pawstock:change-me-before-docker-use@localhost:5432/pawstock_e2e} APP_URL=http://127.0.0.1:3100 BETTER_AUTH_URL=http://127.0.0.1:3100 NEXT_PUBLIC_APP_URL=http://127.0.0.1:3100 pnpm dev --webpack --hostname 127.0.0.1 --port 3100
```

Using Browser/IAB first, verify:
- page identity, nonblank content, no framework overlay, console health;
- screenshots at `390x812` and `1024x768`;
- all 16 screens/states in the acceptance matrix;
- scan overlay, lot sheets, preference sheet;
- tap targets at least 44x44 px;
- no horizontal overflow.

- [ ] **Step 4: Lighthouse PWA score**

Run:

```bash
pnpm dlx lighthouse http://127.0.0.1:3100 --only-categories=pwa --chrome-flags="--headless=new" --output=json --output-path=/tmp/paw-stock-lighthouse.json
```

Expected: PWA score >= 0.90. If it fails, fix the concrete Lighthouse finding before final completion.

## Task 11: Final Verification And Review

**Files:**
- All changed files.

- [ ] **Step 1: Run full local gates**

Run:

```bash
CI=true pnpm test
CI=true pnpm lint
CI=true pnpm typecheck
CI=true pnpm build
pnpm test:e2e
```

- [ ] **Step 2: Dispatch final code review subagent**

Provide the approved design doc, this plan, and the diff range. Require review for:
- visual spec gaps;
- server household/role regressions;
- route/back/URL-state regressions;
- missing tests;
- date/time timezone drift;
- English copy leakage.

- [ ] **Step 3: Fix review findings and rerun affected gates**

Critical and important issues must be fixed before completion. Minor issues may be documented only if they are truly non-blocking visual polish.

- [ ] **Step 4: Final status**

Only after fresh verification, report:
- changed surfaces;
- exact commands run;
- visual QA evidence and screenshots;
- remaining limitations, if any.
