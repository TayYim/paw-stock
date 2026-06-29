# Handoff: Paw Stock — 猫用品管家

## Overview

Paw Stock is a mobile-first household pet supply management PWA. It tracks inventory lots (with FEFO expiry), cat health events, and shared household members — all in Simplified Chinese. The design targets two layouts simultaneously: **phone (≤768 px)** with a bottom 5-tab bar, and **iPad landscape (≥1024 px)** with a fixed left sidebar + master-detail split panels.

---

## About the Design Files

The two `.dc.html` files in this bundle are **high-fidelity HTML prototypes** — interactive design references showing intended look, layout, and interaction flow. They are **not** production code to ship directly.

Your task is to **re-implement these designs in the existing Next.js / Tailwind codebase** (`src/app` + `src/components`), using its established patterns, Prisma schema, and Better Auth session — replacing current placeholder or unstyled UI with the design tokens, layouts, and component structure described below. Pixel-fidelity to the prototypes is the goal.

Prototype files:
- `Paw Stock.dc.html` — full interactive prototype (phone + iPad modes, all screens)
- `Paw Stock 交付说明.dc.html` — this handoff spec document (rendered in browser)

---

## Fidelity

**High-fidelity.** Final colors, typography, spacing, border-radii, shadows, copy, and interaction flows are all specified. Recreate pixel-perfectly using the codebase's existing Tailwind config, component library, and libraries — do not ship the HTML files directly.

---

## Design Tokens

### Colors

| Token name | Hex | Usage |
|---|---|---|
| Primary | `#FF9559` | Main CTA buttons, accent |
| Primary Deep | `#EC6F2C` | Icons, active state, nav fills |
| Peach | `#FFB088` | Gradients, avatar backgrounds |
| Tint | `#FFE9D8` | Active nav background, pill bg |
| Canvas | `#FFF6EE` | Screen / page background |
| Card | `#FFFFFF` | Card surface |
| Border | `#F4E5D6` | Card stroke |
| Ink | `#43352B` | Headings, numeric values |
| Muted | `#7A695B` | Body text |
| Faint | `#A8917F` | Secondary / meta text |
| Amber | `#E2A60E` | Near-expiry warning |
| Red | `#C53A30` | Expired / danger |

Background gradient (screen-level): `radial-gradient(120% 120% at 80% 0%, #FCEEDF, #F4DEC9, #EFD3BB)`

### Typography

- **Chinese body:** Noto Sans SC — weights 400 / 500 / 700 / 900
- **Numbers / headings:** Nunito — weights 600–900 (round, chunky feel)
- **Icons:** Material Symbols Rounded — use `FILL` variation: `1` for active/filled, `0` for default
- Min body font: 12 px. Mobile tap targets: ≥ 44 px.
- Prefer weights 800–900 for titles to achieve the "cute & bold" feel.

### Spacing, Radius, Shadow

| Property | Value |
|---|---|
| Screen padding | 20 px sides |
| Card gap | 10–16 px |
| Section gap | 16–22 px |
| Card radius | 18–24 px |
| Button radius | 14–17 px |
| Pill radius | 999 px |
| Icon block radius | 12–14 px |
| Card shadow | `0 6px 18px rgba(214,140,84,.08)` |
| Primary button glow | `0 12px 24px rgba(255,138,76,.32)` |

### Status Badges (pill shape, `border-radius: 999px`, `font-weight: 800`)

| State | Background | Text color | Label |
|---|---|---|---|
| Normal | `#E2F3E5` | `#2E7D4F` | 正常 |
| Low stock | `#FFE9D8` | `#C2591C` | 低库存 |
| Out of stock | `#FFE9D8` | `#C2591C` | 缺货 |
| Near expiry | `#FFF0C9` | `#A9790B` | 临期 |
| Expired | `#FBDADA` | `#C53A30` | 已过期 |
| Critical | `#FBDADA` | `#C53A30` | 严重 · 高 |
| Admin | `#E2ECFF` | `#3A66B0` | 管理员 |
| Viewer | `#EFE7DE` | `#8A7766` | 只读 |

---

## Screens → Routes → Components

| Screen | Route | Primary component(s) |
|---|---|---|
| 登录 / 注册 | `/login` | `login/login-client.tsx` |
| 首页 Dashboard | `/app` | `app/page.tsx`, `ui/card` |
| 入库 (form + success) | `/app/inbound` | `inventory/inventory-forms` |
| 消耗 (FEFO result) | `/app/consume` | `inventory/inventory-forms` |
| 库存 (list + detail) | `/app/inventory`, `/items/[id]` | `inventory/inventory-cards` |
| 新建 / 编辑物品 | `/app/items/new`, `[id]/edit` | `items/item-forms` |
| 临期 / 过期 | `/app/inventory/expiring` | `inventory/page-shell` |
| 低库存 / 补货 | `/app/inventory/low-stock`, `/shopping` | `shopping/shopping-list` |
| 猫咪 (list + detail) | `/app/cats`, `/cats/[id]` | `cats/cat-list`, `cat-detail` |
| 记录健康事件 | `/app/health/new`, `[id]` | `health/health-event-form` |
| 记录偏好 (bottom sheet) | `/app/preferences/new` | `cats/preference-form` |
| 通知 | `/app/notifications` | `notifications/notification-list` |
| 设置首页 | `/app/settings` | `settings/settings-home` |
| 成员与邀请 | `/app/settings/members`, `/invitations` | `settings/members-settings` |
| 自定义字段 | `/app/settings/custom-fields` | `settings/custom-fields-editor` |
| 扫码 / 批次操作 | Global overlay | `inventory/barcode-lookup`, `bind-form` |

---

## Responsive Layout

### Phone (≤ 768 px)
- **Top header:** app name + household name + role pill + notification bell (unread dot) + settings icon
- **Bottom tab bar:** 5 tabs — 首页 / 库存 / 入库 / 消耗 / 猫咪
  - Active tab: icon filled (`FILL 1`), label in Primary Deep (`#EC6F2C`), tint background pill
  - Inactive: icon outline, Muted text
  - Badge (unread count) on 首页 and 猫咪 tabs
- **List → Detail:** two separate full-screen pages; detail has a back arrow top-left
- Settings and Notifications reachable from header icons

### iPad Landscape (≥ 1024 px)
- **Left sidebar (236 px, fixed):** logo, household block with role badge, 9 nav items with badges, user avatar footer
  - Active nav row: tint background (`#FFE9D8`), Primary Deep text, icon `FILL 1`
  - Inactive: transparent background, Muted text, icon `FILL 0`
- **Inventory and Cats screens:** master-detail split
  - List panel: ~400 px, scrollable
  - Detail panel: flex-1, shows empty-state prompt when nothing selected
- Other screens: full content area

---

## Interactions & Behavior

### Navigation
- Phone: `router.push()` between list and detail; browser back returns to list
- iPad: list + detail side-by-side; selecting a list item updates the right panel without navigation

### Key Overlays
| Overlay | Trigger | Dismiss |
|---|---|---|
| 扫码取景器 | Tap barcode icon | Close / ESC |
| 批次开封确认 | Tap "开封" on lot | Cancel / Confirm |
| 批次调整 | Tap "调整" on lot | Requires reason text |
| 批次丢弃确认 | Tap "丢弃" on lot | Danger confirm |
| 偏好评分/标签弹层 | Tap "记录偏好" | Save / Cancel |

### Form flows
- **入库成功:** show success card with three actions — 继续入库 / 查看库存 / 返回首页
- **消耗不足:** if quantity > current stock, block submission, show inline error "当前仅剩 X"
- **FEFO result:** after consume submission show a breakdown of which lots were deducted and by how much

### Animations
- Cards on screen entry: `opacity 0 → 1, translateY 10px → 0`, duration ~240 ms, staggered
- Bottom sheet: slide up from bottom, backdrop fade in
- Tab switch: icon scale pulse on activation

---

## State Management

| State | Where |
|---|---|
| `activeScreen` / current route | Next.js router (URL) |
| `selectedItemId` (iPad detail) | `useState` in inventory/cats page |
| `householdId`, `role`, `userId` | Better Auth session — derive server-side; never trust client |
| Notification unread count | SWR/polling from `/api/notifications/unread` |
| Form draft | Local `useState` per form; clear on success |

---

## Business Rules (must be implemented exactly)

### 1 — Expiry Classification (household timezone)
- `expiration_date` NULL → no badge
- < today → **已过期** (red)
- today ≤ date ≤ today + `expiration_warning_days` (default 30) → **临期** (amber)
- else → **正常** (green)

### 2 — Low Stock
- `current_quantity === 0` OR `current_quantity ≤ low_stock_threshold` → low-stock badge + added to shopping list
- `inactive` items: excluded by default; can be manually added

### 3 — FEFO Consume (First-Expired-First-Out)
- Only lots with `current_quantity > 0` and `active = true`
- Sort: earliest `expiration_date` first; NULL expiry last
- Split across lots as needed; write one `stock_movement` record per lot deducted
- If total available < requested quantity: **block** submit, show "当前仅剩 X"
- Use `decimal.js` for quantity arithmetic

### 4 — Stock Movement Types
`inbound` / `consume` / `adjust` / `correction` / `discard` / `open`
Quantity always positive; direction encoded in `type`. Hard-delete is forbidden on movements and lots.

### 5 — Roles
| Role | Permissions |
|---|---|
| `owner` | All + transfer ownership + export |
| `admin` | Manage items, cats, invite members |
| `member` | Inbound, consume, record health/pref |
| `viewer` | Read-only; hide all write actions in UI |

Viewer mode: hide all add/edit/delete/consume/inbound buttons. Show a "只读" badge in header/sidebar.

### 6 — Custom Fields
Entities: `cat` / `item` / `stock_lot` / `health_event`
Values stored in `custom_fields` (jsonb) — no schema migration needed.
Forms render field definitions dynamically; validate `required` and type constraints client-side.

### Security
- `household_id` always derived from server session — never from client payload
- All quantity mutations inside a DB transaction; reject if result would go negative

---

## Acceptance Criteria & Tests

### Visual / Layout
- [ ] All 16 screens render at phone (390 px) and iPad (1024 px) widths with no overflow or truncation
- [ ] Color tokens match spec exactly (snapshot or Chromatic visual diff)
- [ ] Bottom tab bar visible on phone; sidebar visible on iPad ≥ 1024 px
- [ ] Master-detail split on Inventory and Cats on iPad: list ~400 px, detail flex-1
- [ ] Active tab/nav item uses filled icon + tint background
- [ ] All status badges use correct background/text color pairs from the token table
- [ ] Tap targets ≥ 44 × 44 px (use `axe-core` or manual check)

### Expiry Logic
- [ ] Unit test: item with `expiration_date = null` → no badge
- [ ] Unit test: item expired yesterday → 已过期 badge (red)
- [ ] Unit test: item expiring in 15 days (warning = 30) → 临期 badge (amber)
- [ ] Unit test: item expiring in 45 days → 正常 (green)
- [ ] Timezone: classification uses household's configured TZ (not UTC)

### Low Stock
- [ ] Unit test: `current_quantity = 0` → low-stock + appears in shopping list
- [ ] Unit test: `quantity ≤ threshold` → low-stock badge
- [ ] Inactive items excluded from auto shopping list; manual add still works

### FEFO Consume
- [ ] Unit test: two lots [qty=3, exp=Jan], [qty=5, exp=Mar]; consume 4 → deducts all 3 from Jan lot + 1 from Mar lot; two movement records written
- [ ] Unit test: consume 10 when total = 7 → 400 error "当前仅剩 7", no movement written
- [ ] Unit test: lot with null expiry consumed last when other lots exist
- [ ] DB transaction rolls back both movements if any insert fails

### Roles / Auth
- [ ] E2E: viewer cannot see inbound/consume/edit buttons
- [ ] E2E: member can inbound but cannot access settings/members
- [ ] API: POST /api/movements with a spoofed `household_id` is rejected (uses session)

### Custom Fields
- [ ] Dynamic form renders all field definitions for an entity
- [ ] Required field not filled → client-side validation blocks submit
- [ ] Values persisted in `custom_fields` jsonb column

### Notifications
- [ ] Daily job creates notifications for items with low stock / near expiry / expired
- [ ] Unread count badge on tab/sidebar updates without full page reload

### General
- [ ] All UI text in Simplified Chinese
- [ ] No English placeholders visible in production build
- [ ] Lighthouse PWA score ≥ 90 on mobile

---

## Assets & Fonts

Load via Google Fonts CDN (already in existing `layout.tsx` or add):
```html
<link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,400,0,0..200&family=Nunito:wght@500;600;700;800;900&family=Noto+Sans+SC:wght@400;500;700;900&display=swap" rel="stylesheet">
```

Material Symbols usage: add `font-variation-settings: 'FILL' 1` for filled/active state, `'FILL' 0` for outline.

No proprietary image assets — use colored gradient div blocks or initials avatars as shown in prototype.

---

## Implementation Order (suggested)

1. **Tokens first** — wire colors, radii, shadows into Tailwind config or CSS vars
2. **Shell** — phone header + bottom tabs / iPad sidebar (responsive breakpoint)
3. **Dashboard** (`/app`) — stat cards + quick-action grid
4. **Inventory list + detail** — lot cards with status badges, master-detail on iPad
5. **Inbound + Consume forms** — FEFO logic + success/error states
6. **Cats list + detail + health/preference forms**
7. **Notifications + Settings + Members**
8. **Barcode overlay + custom fields editor**
9. **Tests** — unit (expiry, FEFO, roles) → E2E (auth flows, mutations)

---

*Design reference: `Paw Stock.dc.html` (open in browser for interactive prototype)*
*Spec document: `Paw Stock 交付说明.dc.html`*
*Last updated: 2026-06-29*
