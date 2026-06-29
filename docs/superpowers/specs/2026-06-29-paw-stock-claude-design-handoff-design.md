# Paw Stock Claude Design Handoff Implementation Design

## Goal

Re-implement the Claude Design handoff in the existing Next.js app with high visual fidelity to `documents/design_handoff_paw_stock/Paw Stock.dc.html` and the requirements in `documents/design_handoff_paw_stock/README.md`, while preserving the app's existing server actions, Better Auth session boundaries, Drizzle data model, Simplified Chinese copy, and `Asia/Shanghai` policy.

## Source Of Truth

- `documents/design_handoff_paw_stock/README.md` defines acceptance criteria, tokens, responsive behavior, routes, and business rules.
- `documents/design_handoff_paw_stock/Paw Stock.dc.html` is the visual source for component anatomy, spacing, nav states, split panes, overlays, icon names, and sample screen rhythm.
- Existing production code remains authoritative for data access, permissions, server-side household derivation, FEFO mutation behavior, custom-field persistence, and notification generation unless a handoff acceptance test proves a gap.

## Source Precedence

When sources disagree, use this order:

1. README semantic requirements and token tables win for business rules, badge labels, and exact semantic color pairs.
2. Prototype values win for component anatomy, spacing, sheet/modal construction, icon names, and visual details absent from the README.
3. Existing app code wins for data ownership, session boundaries, route compatibility, and server mutation mechanics.

Concrete conflict resolution: low-stock and out-of-stock badges use the README color pair `#FFE9D8` / `#C2591C`, not the prototype helper's nearby `#FFE2CF`.

## Design Approach Options

### Option A: Full rewrite of every route

Replace route components with copied structure from the prototype. This would maximize local visual control, but it risks breaking existing server/action flows, permissions, custom-field rendering, and test coverage.

### Option B: Token-first shared shell and component retheme

Introduce a Paw Stock design system layer, then retheme shared shells, badges, cards, forms, lists, and high-traffic route components. Preserve existing data queries and mutation flows. Add specific responsive behaviors where the handoff requires a different model, especially iPad sidebar and master-detail.

### Option C: CSS-only reskin

Change global colors and a few primitives. This is fastest but cannot satisfy iPad master-detail, Material Symbols active states, dashboard hero rhythm, bottom sheets, or visual checklist requirements.

## Chosen Approach

Use Option B. It is the best fit for this codebase because most routes and business flows already exist, but the current UI is mobile-only and slate/zinc-styled. A shared design layer gives consistent fidelity without throwing away working server-side behavior.

## Architecture

### Visual System

Create a Paw Stock visual foundation in global CSS and small shared components:

- CSS variables for the exact handoff tokens:

| Token | Value | Use |
| --- | --- | --- |
| `--paw-primary` | `#FF9559` | Main CTAs, scan buttons, active controls |
| `--paw-primary-deep` | `#EC6F2C` | Active nav text/icons, secondary accent |
| `--paw-peach` | `#FFB088` | Gradients and avatar backgrounds |
| `--paw-tint` | `#FFE9D8` | Active nav background and orange pills |
| `--paw-canvas` | `#FFF6EE` | App content background |
| `--paw-card` | `#FFFFFF` | Card surface |
| `--paw-border` | `#F4E5D6` | Card stroke |
| `--paw-ink` | `#43352B` | Headings, numeric values |
| `--paw-muted` | `#7A695B` | Body text |
| `--paw-faint` | `#A8917F` | Secondary/meta text |
| `--paw-amber` | `#E2A60E` | Near-expiry warning |
| `--paw-red` | `#C53A30` | Expired/danger |
| `--paw-success-bg` | `#E2F3E5` | Normal badge background |
| `--paw-success-text` | `#2E7D4F` | Normal badge text |
| `--paw-role-blue-bg` | `#E2ECFF` | Admin badge background |
| `--paw-role-blue-text` | `#3A66B0` | Admin badge text |
| `--paw-viewer-bg` | `#EFE7DE` | Viewer badge background |
| `--paw-viewer-text` | `#8A7766` | Viewer badge text |

- Screen gradient: `radial-gradient(120% 120% at 80% 0%, #FCEEDF 0%, #F4DEC9 55%, #EFD3BB 100%)`.
- Prototype-only support tokens: sheet surface `#FFF8F1`, form field surface `#FFFBF6`, form border `#ECD9C6`, sidebar divider `#F1DECB`, row divider `#F6EADD`, scanner scrim `rgba(28,22,17,.92)`.
- Radius and shadow constants: card radius `18-24px`, button radius `14-17px`, icon block radius `12-14px`, pill radius `999px`, card shadow `0 6px 18px rgba(214,140,84,.08)`, primary glow `0 12px 24px rgba(255,138,76,.32)`.
- Font stack: Nunito for headings/numbers and Noto Sans SC for Chinese body, loaded in `src/app/layout.tsx`. Keep fallbacks robust.
- Material Symbols Rounded helper class `.paw-ms` with active fill toggled by `font-variation-settings`.
- Utility classes for Paw cards, pills, form controls, primary glow buttons, screen entry animation, and bottom-sheet animation.
- Badge variants must match these exact color pairs:

| Variant | Background | Text | Label |
| --- | --- | --- | --- |
| Normal | `#E2F3E5` | `#2E7D4F` | `正常` |
| Low stock | `#FFE9D8` | `#C2591C` | `低库存` |
| Out of stock | `#FFE9D8` | `#C2591C` | `缺货` |
| Near expiry | `#FFF0C9` | `#A9790B` | `临期` |
| Expired | `#FBDADA` | `#C53A30` | `已过期` |
| Critical | `#FBDADA` | `#C53A30` | `严重 · 高` |
| Admin | `#E2ECFF` | `#3A66B0` | `管理员` |
| Viewer | `#EFE7DE` | `#8A7766` | `只读` |

### App Shell

Replace the mobile-only `AppShell` with a responsive shell:

- Phone `<= 768px`: sticky top header, household/role pill, notification/settings icon buttons, content constrained to phone width, bottom 5-tab nav.
- Intermediate `769-1023px`: keep the phone navigation model with wider content, because the handoff only defines phone and iPad-landscape targets. It must still avoid overflow.
- iPad landscape `>= 1024px`: fixed 236px sidebar, 9 nav items, role/household block, user footer, no bottom tab. Content area fills remaining width.
- Active nav uses tint background, primary-deep text, and Material Symbol `FILL 1`; inactive uses muted text and `FILL 0`.
- Shell data is server-owned. `src/app/app/layout.tsx` calls `requireUserContext()` and a new shell query that derives unread notifications and shopping badge counts from the server-side `UserContext`.
- Add `GET /api/notifications/unread` using the same session-derived household/user filtering. A small client badge component polls it and updates tab/sidebar badges without a full page reload.
- The fixed phone 5-tab nav always includes 首页 / 库存 / 入库 / 消耗 / 猫咪 to match the handoff. Viewer users still see these navigation entries, but write screens render a read-only guard and no submit/write controls. Dashboard quick actions and detail-level write buttons are hidden for viewers.

### Material Symbols Mapping

Use Material Symbols Rounded for prototype-visible icons. Lucide may remain only in non-prototype internal affordances after review.

| Surface | Icon names |
| --- | --- |
| Logo | `pets` |
| Phone header | `notifications`, `settings` |
| Main nav | `home`, `inventory_2`, `add_circle`, `restaurant`, `pets` |
| Sidebar extra nav | `schedule`, `shopping_cart`, `notifications`, `settings` |
| Dashboard metrics | `inventory_2`, `shopping_cart`, `schedule`, `error`, `notifications` |
| Quick actions | `add_circle`, `restaurant`, `medical_services`, `shopping_cart` |
| Inventory controls | `qr_code_scanner`, `search`, `location_on`, `chevron_right` |
| Item actions | `add_circle`, `restaurant`, `edit`, `qr_code_scanner` |
| Lot sheets | `lock_open`, `tune`, `delete` |
| Cat/health | `pets`, `sick`, `water_drop`, `medication`, `local_hospital`, `monitoring`, `favorite`, `block` |
| Settings | `home`, `group`, `category`, `location_on`, `tune`, `download`, `notifications`, `content_copy` |
| Navigation/detail controls | `arrow_back`, `close`, `check_circle`, `star` |

### Route Surfaces

Retheme all listed surfaces using shared components and existing data:

- `/login`: warm centered auth card, logo block, tab switch, primary CTA.
- `/app`: dashboard hero, metrics, quick actions, cats, recent inventory movements, health events.
- `/app/inventory`, `/app/items/[id]`: inventory list cards, filter chips/search, status badges, item detail cards, lot cards.
- `/app/cats`, `/app/cats/[id]`: cat cards, status pills, detail hero, quick health actions, timeline, preferences.
- `/app/inbound`, `/app/consume`: form controls, scanner entry, inline insufficient-stock error, success states with actions and FEFO breakdown where data is available.
- `/app/inventory/expiring`, `/app/inventory/low-stock`, `/app/shopping`: same card language and badges.
- `/app/notifications`, `/app/settings`, settings subpages, members, invitations, custom fields: retheme shared settings components.
- Barcode lookup/bind, lot actions, and preference flows use required overlays/sheets defined below without changing server-side household/permission behavior.

### Sixteen-Screen Acceptance Matrix

Every screen in this matrix must render at `390x812` and `1024x768` with no horizontal overflow, no truncation of primary text/controls, correct tokens, and screenshot evidence.

| # | Screen | Route/state | Phone behavior | iPad behavior |
| --- | --- | --- | --- | --- |
| 1 | 登录 / 注册 | `/login` | Centered warm auth card, login/register tabs | Centered card on warm canvas, no app sidebar |
| 2 | 首页 Dashboard | `/app` | Header + bottom tabs, hero card, metrics, quick actions | Sidebar + full content dashboard |
| 3 | 入库 | `/app/inbound`, success state | Form and success card with 继续入库 / 查看库存 / 返回首页 | Same content in main area, no bottom tab |
| 4 | 消耗 | `/app/consume`, insufficient and FEFO success states | Inline `当前仅剩 X` block and FEFO result | Same content in main area |
| 5 | 库存列表 | `/app/inventory` | Full-screen list; card taps navigate to detail route | Left master panel, optional empty/right detail |
| 6 | 物品详情 | `/app/items/[id]`, iPad `?itemId=` panel | Separate page with back affordance | Right detail panel or direct detail route |
| 7 | 新建 / 编辑物品 | `/app/items/new`, `/app/items/[id]/edit` | Paw form controls and dynamic custom fields | Main content form |
| 8 | 临期 / 过期 | `/app/inventory/expiring` | Expired and expiring grouped cards | Main content list |
| 9 | 低库存 / 补货 | `/app/inventory/low-stock`, `/app/shopping` | Low-stock cards and shopping status/action cards | Main content list |
| 10 | 猫咪列表 | `/app/cats` | Full-screen cat cards; taps navigate to detail route | Left master panel, optional empty/right detail |
| 11 | 猫咪详情 | `/app/cats/[id]`, iPad `?catId=` panel | Separate page with back affordance | Right detail panel or direct detail route |
| 12 | 记录健康事件 | `/app/health/new`, `/app/health/[id]/edit` | Paw form controls and severity chips | Main content form |
| 13 | 记录偏好 | `/app/preferences/new`, bottom sheet trigger from detail | Bottom-sheet anatomy with rating/tags | Sheet or main content depending route entry |
| 14 | 通知 | `/app/notifications` | Notification cards and mark-all action | Sidebar badge plus full content list |
| 15 | 设置首页 | `/app/settings` | Settings group rows | Sidebar + main content rows |
| 16 | 成员 / 邀请 / 自定义字段 | `/app/settings/members`, `/app/settings/invitations`, `/app/settings/custom-fields` | Member cards, invite codes, dynamic field editor | Main content admin surfaces |

### Responsive Master-Detail

Inventory and cats get a true split-pane layout at `>= 1024px`:

- Left list panel: about 400-412px, scrollable, beige border-right.
- Right detail panel: flex-1, scrollable.
- Selecting from the list updates `?itemId=` or `?catId=` in the URL and renders the corresponding detail in the same route when the id is present.
- Existing full detail routes remain valid and are used for phone navigation and direct links.
- Empty iPad detail pane shows the prototype-style prompt when no selection is present.
- Extract reusable presentational detail components before adding split panes: `ItemDetailContent` from `src/app/app/items/[id]/page.tsx` and `CatDetailContent` from `src/app/app/cats/[id]/page.tsx`. The route pages and split panes share those components rather than duplicating JSX or moving data fetching into clients.
- Split-pane pages remain server routes keyed by `searchParams`. Client code may only update the URL and selected-state affordance.
- Filters preserve `itemId` / `catId` if the selected record remains in the filtered results. If the selected record is filtered out, the right pane shows the empty-state prompt and the next filter submit clears the stale selection. Search/category/status params must not break existing form params such as `/app/inbound?itemId=...` or `/app/preferences/new?catId=...&itemId=...`.

This avoids hidden client-only state for selected ids and keeps browser back/deep links meaningful.

### Required Overlays And Sheets

| Overlay | Trigger | Required behavior |
| --- | --- | --- |
| 扫码取景器 | Barcode icon / scan buttons | Full-screen dark scrim, close button, 240px scanner frame, primary orange brackets/line, ESC/close dismiss. Lookup/bind server behavior remains unchanged. |
| 批次开封确认 | Lot `开封` action | Bottom sheet with batch summary, cancel/confirm, writes `open` movement only after confirm. |
| 批次调整 | Lot `调整` action | Bottom sheet with adjusted quantity, original quantity, required reason text, cancel/confirm. Submit is blocked without reason. |
| 批次丢弃确认 | Lot `丢弃` action | Danger bottom sheet, explicit copy that lot is not hard-deleted, reason input, danger confirm. |
| 偏好评分/标签弹层 | `记录偏好` from item/cat detail or route | Bottom sheet with cat selector, rating stars, preference chips, reaction tags, save/cancel. |

Sheet anatomy: bottom anchored, `#FFF8F1` surface, `26px 26px 0 0` radius, 44x5 handle, backdrop `rgba(40,28,18,.42)`, `popIn`/slide-up motion, and accessible focus/escape dismissal.

### Implementation Architecture Contracts

- `src/app/app/layout.tsx` remains server-owned. It fetches `UserContext` and shell badge data from server queries before rendering `AppShell`.
- `AppShell` may contain client child components for pathname-based active state and polling badges, but those clients receive already-derived ids/counts only and never decide household membership.
- Centralize Paw primitives in `src/components/ui/*` and map `settings/app-ui.tsx`, inventory badges, and cat pills onto those primitives. Do not create a third parallel style system.
- User-facing date and time formatting uses the household timezone whenever the page has `UserContext`; otherwise default to `Asia/Shanghai`. Runtime local timezone and UTC slicing are not acceptable for visible date/time labels.
- Detail, list, and form routes preserve existing direct URLs and current server-action query parameters.

### Business Rules

Preserve existing implementation:

- Expiry classification uses household timezone through `getTodayInTimeZone`.
- Low-stock excludes inactive items by default.
- FEFO consumption uses `decimal.js`, active positive lots, earliest expiration first, null expiration last, transaction-based movement writes, and insufficient-stock blocking.
- Server actions derive household from `requireUserContext`; client payload household ids remain ignored/rejected.
- Custom fields remain JSON-backed and dynamic through existing helpers.

Add failing acceptance or regression tests before each major slice. Do not rewrite business logic unless a red test proves the current behavior diverges from the handoff.

### Interaction Model

- Use Next.js routes for major navigation.
- Use small client components only where the UI needs local state: mobile nav active state, scan overlay open/close, bottom sheets, and optional client helpers for iPad list selection. Existing server-action redirect and query-parameter success flows stay route-driven.
- Prefer server components for data-heavy pages and pass minimal serializable props to client components.
- Viewer role hides write actions across shell/dashboard/list/detail/form entry points and shows `只读` badges.

### Testing And Verification

Use TDD for behavior changes:

- Add failing unit tests for visual tokens/badge classes, Material Symbol fill classes, shell responsive nav, and any business acceptance gaps before implementation.
- Add an iPad Playwright project at `1024x768` and a phone visual project at `390x812`.
- Add explicit master-detail Playwright tests for inventory and cats: initial empty pane, selecting an item/cat, URL query behavior, direct deep link, filter/back behavior, and no horizontal overflow.
- Keep the existing mobile acceptance flow as the broad regression test.
- Use browser visual QA against the local app: phone and iPad screenshots for all 16 screens/states, no horizontal overflow, visible bottom tabs/sidebar, active filled icons, master-detail, status badges, and tap targets.
- Replace the README's nonexistent `POST /api/movements` spoof check with server-action tests that submit forged `householdId`, cross-household `itemId`, `catId`, `lotId`, and `shoppingListItemId` values to the actual actions.
- Add FEFO transaction rollback coverage where the second lot update or movement insert fails and no partial stock deduction remains.
- Add an Asia/Shanghai boundary test through the query/page layer for expiry classification near UTC day rollover.
- Add a no-visible-English scan for the 16-screen route set with an allowlist for `Paw Stock`, emails, URLs, barcodes, brand names, and technical file/download terms.
- Add custom-field visual/regression tests for required-field blocking and label-not-raw-key display after the retheme.
- Test unread badge behavior with the new `/api/notifications/unread` polling path so the count updates without a full page reload.

The repo does not currently have Chromatic, axe-core, or Lighthouse installed. Color-token checks will be covered by unit tests and screenshot review. Tap targets must be covered by Playwright geometry checks. Lighthouse must be run through a repeatable command, for example `pnpm dlx lighthouse http://127.0.0.1:3100 --only-categories=pwa --chrome-flags="--headless=new" --output=json --output-path=/tmp/paw-stock-lighthouse.json`, before claiming the PWA score criterion.

## Implementation Slices

1. Token and icon foundation: fonts, CSS vars, badge/button/card/form primitives, tests.
2. Responsive shell and navigation: phone header/bottom tabs, iPad sidebar, unread badge support, tests.
3. Visual/e2e QA harness: add phone/iPad projects and initial red master-detail/overflow tests early so later UI work is pinned.
4. Dashboard and login: visible first impression and core app landing.
5. Inventory list/detail extraction and iPad master-detail.
6. Cats list/detail extraction and iPad master-detail.
7. Forms and transactional surfaces: inbound, consume, item form, health form, preference entry.
8. Notifications/settings/members/custom fields/shopping/alert pages.
9. Final visual QA: all 16 screens, overlay states, tap targets, screenshots, Lighthouse, and checklist pass.

## Risks And Mitigations

- Scope is large. Mitigation: change shared primitives first, then apply page slices with tests and visual checks after each major surface.
- Material Symbols differs from existing lucide icons. Mitigation: keep lucide where it is not visible in the prototype only if needed, but use Material Symbols for shell/nav/prototype-matched controls.
- iPad master-detail can conflict with route-based existing details. Mitigation: use search params for selected ids and preserve existing detail routes.
- Visual regression tooling is missing. Mitigation: add multi-viewport Playwright smoke and screenshot capture; report any unimplemented Chromatic/Lighthouse parts if dependency changes are not made.
- Business logic already has meaningful tests. Mitigation: avoid broad server refactors; add only red tests for specific gaps.
