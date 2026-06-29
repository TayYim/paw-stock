import Link from "next/link";
import { ClipboardCheck, MinusCircle, PackagePlus, Search } from "lucide-react";
import type { ReactNode } from "react";

import { CustomFieldsEditor } from "@/components/settings/custom-fields-editor";
import { consumeAction, inboundAction } from "@/server/actions/inventory";
import type {
  InventoryCustomFieldDefinition,
  InventoryItemCard,
  InventoryPermissionFlags,
} from "@/server/queries/inventory";
import { formatQuantity } from "@/components/inventory/status-badges";

type LocationOption = {
  id: string;
  name: string;
  description: string | null;
};

type CatOption = {
  id: string;
  name: string;
  currentStatus: string | null;
};

export function InboundForm({
  items,
  locations,
  selectedItemId,
  shoppingListItemId,
  itemQuery,
  today,
  customFields,
  permissions,
  formErrorField,
  formErrorMessage,
}: {
  items: InventoryItemCard[];
  locations: LocationOption[];
  selectedItemId?: string;
  shoppingListItemId?: string;
  itemQuery?: string;
  today: string;
  customFields: InventoryCustomFieldDefinition[];
  permissions: InventoryPermissionFlags;
  formErrorField?: string;
  formErrorMessage?: string;
}) {
  if (!permissions.canInbound) {
    return <ReadOnlyNotice title="当前账号只能查看" description="只读账号无法执行入库操作，请联系屋主或管理员调整权限。" />;
  }

  if (items.length === 0) {
    return <ReadOnlyNotice title="还没有物品" description="先创建物品主数据，再记录入库批次。" />;
  }

  const selectedItemMissing = Boolean(
    selectedItemId && !items.some((item) => item.id === selectedItemId),
  );
  if (selectedItemMissing) {
    return (
      <div className="grid gap-3">
        <InboundItemSearch itemQuery={itemQuery} resultCount={items.length} />
        <ReadOnlyNotice
          title="没有找到链接中的物品"
          description="这个链接指向的物品已归档或不可访问。请重新扫码、搜索物品，或新建物品后再入库。"
        />
      </div>
    );
  }

  const visibleItems = filterOperationItems(items, itemQuery, selectedItemId);
  const selectedItem = visibleItems.find((item) => item.id === selectedItemId) ?? visibleItems[0];

  return (
    <div className="grid gap-3">
      <InboundItemSearch
        itemQuery={itemQuery}
        resultCount={visibleItems.length}
        selectedItemId={selectedItemId}
        shoppingListItemId={shoppingListItemId}
      />
      {visibleItems.length === 0 ? (
        <InboundNoMatchingItems itemQuery={itemQuery} />
      ) : (
        <form action={inboundAction} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <PackagePlus className="size-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-950">填写入库批次</h2>
              <p className="text-sm text-slate-500">同一物品可按不同过期日分别入库。</p>
            </div>
          </div>

          <div className="mt-5 grid gap-4">
            <FormField label="入库物品" error={fieldError("itemId", formErrorField, formErrorMessage)}>
              <select name="itemId" defaultValue={selectedItem?.id} required className={fieldClass}>
                {visibleItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}（当前 {formatQuantity(item.totalQuantity, item.defaultUnit)}）
                  </option>
                ))}
              </select>
            </FormField>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="数量" error={fieldError("quantity", formErrorField, formErrorMessage)}>
                <input
                  name="quantity"
                  inputMode="decimal"
                  placeholder="例如 12"
                  required
                  className={fieldClass}
                />
              </FormField>
              <FormField label="单位" error={fieldError("unit", formErrorField, formErrorMessage)}>
                <input
                  name="unit"
                  defaultValue={selectedItem?.defaultUnit ?? ""}
                  placeholder="罐 / 袋 / kg"
                  required
                  className={fieldClass}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="入库日期" error={fieldError("receivedDate", formErrorField, formErrorMessage)}>
                <input name="receivedDate" type="date" defaultValue={today} required className={fieldClass} />
              </FormField>
              <FormField label="购买日期">
                <input name="purchaseDate" type="date" className={fieldClass} />
              </FormField>
              <FormField label="过期日期">
                <input name="expirationDate" type="date" className={fieldClass} />
              </FormField>
            </div>

            <FormField label="存放位置">
              <select name="locationId" defaultValue="" className={fieldClass}>
                <option value="">使用默认或暂不指定</option>
                {locations.map((location) => (
                  <option key={location.id} value={location.id}>
                    {location.name}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="批次备注">
              <textarea
                name="lotNote"
                rows={3}
                placeholder="例如：整箱未拆、冰箱冷藏、优先给年糕"
                className={`${fieldClass} resize-none py-3`}
              />
            </FormField>

            <CustomFieldsEditor definitions={customFields} />
            {shoppingListItemId ? (
              <input type="hidden" name="shoppingListItemId" value={shoppingListItemId} />
            ) : null}
            <button className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 text-base font-semibold text-white">
              <ClipboardCheck className="size-5" />
              确认入库
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function InboundItemSearch({
  itemQuery,
  resultCount,
  selectedItemId,
  shoppingListItemId,
}: {
  itemQuery?: string;
  resultCount: number;
  selectedItemId?: string;
  shoppingListItemId?: string;
}) {
  return (
    <form action="/app/inbound" className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
      {selectedItemId ? <input type="hidden" name="itemId" value={selectedItemId} /> : null}
      {shoppingListItemId ? (
        <input type="hidden" name="shoppingListItemId" value={shoppingListItemId} />
      ) : null}
      <label className="grid gap-2 text-sm font-semibold text-slate-700">
        <span>搜索入库物品</span>
        <span className="relative min-w-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            name="itemQuery"
            defaultValue={itemQuery ?? ""}
            placeholder="名称、品牌、规格、分类、条码"
            className="min-h-12 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-base text-slate-950 outline-none focus:border-slate-400"
          />
        </span>
      </label>
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="text-xs font-semibold text-slate-500">{resultCount} 个可入库物品</span>
        <div className="flex gap-2">
          {itemQuery ? (
            <Link
              href={inboundPath({ itemId: selectedItemId, shoppingListItemId })}
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700"
            >
              清除
            </Link>
          ) : null}
          <button className="inline-flex min-h-10 items-center justify-center rounded-xl bg-slate-950 px-3 text-sm font-semibold text-white">
            搜索
          </button>
        </div>
      </div>
    </form>
  );
}

function InboundNoMatchingItems({ itemQuery }: { itemQuery?: string }) {
  const href = itemQuery
    ? `/app/inbound?mode=new&itemQuery=${encodeURIComponent(itemQuery)}`
    : "/app/inbound?mode=new";

  return (
    <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4 shadow-sm">
      <h2 className="text-base font-bold text-slate-950">没有匹配物品</h2>
      <p className="mt-1 text-sm leading-6 text-slate-600">
        换一个名称、品牌、规格、分类或条码搜索；确认是新物品时，可以先建物品资料。
      </p>
      <Link
        href={href}
        className="mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 text-sm font-semibold text-white"
      >
        <PackagePlus className="size-4" />
        新建物品并继续入库
      </Link>
    </div>
  );
}

export function ConsumeForm({
  items,
  cats,
  selectedItemId,
  itemQuery,
  permissions,
  formErrorField,
  formErrorMessage,
}: {
  items: InventoryItemCard[];
  cats: CatOption[];
  selectedItemId?: string;
  itemQuery?: string;
  permissions: InventoryPermissionFlags;
  formErrorField?: string;
  formErrorMessage?: string;
}) {
  if (!permissions.canConsume) {
    return <ReadOnlyNotice title="当前账号只能查看" description="只读账号无法记录消耗，请联系屋主或管理员调整权限。" />;
  }

  if (items.length === 0) {
    return <ReadOnlyNotice title="没有可消耗库存" description="当前没有正数库存，请先记录入库。" />;
  }

  const visibleItems = filterConsumeItems(items, itemQuery, selectedItemId);
  const selectedItem = visibleItems.find((item) => item.id === selectedItemId) ?? visibleItems[0];

  return (
    <div className="grid gap-3">
      <ConsumeItemSearch itemQuery={itemQuery} resultCount={visibleItems.length} />
      {visibleItems.length === 0 ? (
        <ReadOnlyNotice title="没有匹配物品" description="换一个名称、品牌或条码搜索，或清除搜索条件后再记录消耗。" />
      ) : (
        <form action={consumeAction} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-sky-100 text-sky-700">
              <MinusCircle className="size-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-950">记录消耗</h2>
              <p className="text-sm text-slate-500">系统会按先到期先扣减，避免库存扣成负数。</p>
            </div>
          </div>

          <div className="mt-5 grid gap-4">
            <FormField label="消耗物品" error={fieldError("itemId", formErrorField, formErrorMessage)}>
              <select name="itemId" defaultValue={selectedItem?.id} required className={fieldClass}>
                {visibleItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}（剩余 {formatQuantity(item.totalQuantity, item.defaultUnit)}）
                  </option>
                ))}
              </select>
            </FormField>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="数量" error={fieldError("quantity", formErrorField, formErrorMessage)}>
                <input
                  name="quantity"
                  inputMode="decimal"
                  placeholder="例如 1"
                  required
                  className={fieldClass}
                />
              </FormField>
              <FormField label="关联猫咪">
                <select name="catId" defaultValue="" className={fieldClass}>
                  <option value="">不关联猫咪</option>
                  {cats.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>

            <FormField label="备注">
              <textarea
                name="note"
                rows={3}
                placeholder="例如：早餐吃完、开了一罐、丢掉剩余半袋"
                className={`${fieldClass} resize-none py-3`}
              />
            </FormField>

            <button className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 text-base font-semibold text-white">
              <ClipboardCheck className="size-5" />
              确认扣减
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function ConsumeItemSearch({
  itemQuery,
  resultCount,
}: {
  itemQuery?: string;
  resultCount: number;
}) {
  return (
    <form action="/app/consume" className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
      <label className="grid gap-2 text-sm font-semibold text-slate-700">
        <span>搜索物品</span>
        <span className="relative min-w-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            name="itemQuery"
            defaultValue={itemQuery ?? ""}
            placeholder="名称、品牌、规格、分类、条码"
            className="min-h-12 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-base text-slate-950 outline-none focus:border-slate-400"
          />
        </span>
      </label>
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="text-xs font-semibold text-slate-500">{resultCount} 个可消耗物品</span>
        <div className="flex gap-2">
          {itemQuery ? (
            <Link
              href="/app/consume"
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700"
            >
              清除
            </Link>
          ) : null}
          <button className="inline-flex min-h-10 items-center justify-center rounded-xl bg-slate-950 px-3 text-sm font-semibold text-white">
            搜索
          </button>
        </div>
      </div>
    </form>
  );
}

function filterConsumeItems(items: InventoryItemCard[], query: string | undefined, selectedItemId: string | undefined) {
  return filterOperationItems(items, query, selectedItemId);
}

function filterOperationItems(items: InventoryItemCard[], query: string | undefined, selectedItemId: string | undefined) {
  const normalizedQuery = normalizeSearchText(query);
  const filtered = normalizedQuery
    ? items.filter((item) => matchesOperationItem(item, normalizedQuery))
    : items;

  if (!selectedItemId || filtered.some((item) => item.id === selectedItemId)) {
    return filtered;
  }

  const selectedItem = items.find((item) => item.id === selectedItemId);
  return selectedItem ? [selectedItem, ...filtered] : filtered;
}

function matchesOperationItem(item: InventoryItemCard, normalizedQuery: string) {
  return [
    item.name,
    item.brand,
    item.spec,
    item.categoryName,
    item.firstBarcode,
    ...item.barcodeCodes,
  ].some((value) => normalizeSearchText(value).includes(normalizedQuery));
}

function inboundPath({
  itemId,
  shoppingListItemId,
}: {
  itemId?: string;
  shoppingListItemId?: string;
}) {
  const params = new URLSearchParams();
  if (itemId) params.set("itemId", itemId);
  if (shoppingListItemId) params.set("shoppingListItemId", shoppingListItemId);
  const query = params.toString();
  return query ? `/app/inbound?${query}` : "/app/inbound";
}

function normalizeSearchText(value: string | null | undefined) {
  return (value ?? "").trim().toLowerCase();
}

function ReadOnlyNotice({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-bold text-slate-950">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
    </div>
  );
}

function FormField({
  label,
  children,
  error,
}: {
  label: string;
  children: ReactNode;
  error?: string;
}) {
  return (
    <label className="grid min-w-0 gap-2 text-sm font-semibold text-slate-700">
      <span>{label}</span>
      {children}
      {error ? <span className="text-xs font-normal leading-5 text-red-600">{error}</span> : null}
    </label>
  );
}

function fieldError(name: string, errorField?: string, errorMessage?: string) {
  return errorField === name ? errorMessage : undefined;
}

const fieldClass =
  "min-h-12 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 text-base text-slate-950 outline-none focus:border-slate-400 disabled:opacity-60";
