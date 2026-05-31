import { ClipboardCheck, MinusCircle, PackagePlus } from "lucide-react";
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
  today: string;
  customFields: InventoryCustomFieldDefinition[];
  permissions: InventoryPermissionFlags;
  formErrorField?: string;
  formErrorMessage?: string;
}) {
  const selectedItem = items.find((item) => item.id === selectedItemId) ?? items[0];

  if (!permissions.canInbound) {
    return <ReadOnlyNotice title="当前账号只能查看" description="viewer 无法执行入库操作，请联系屋主或管理员调整权限。" />;
  }

  if (items.length === 0) {
    return <ReadOnlyNotice title="还没有物品" description="先创建物品主数据，再记录入库批次。" />;
  }

  return (
    <form action={inboundAction} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-3">
        <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
          <PackagePlus className="size-5" />
        </span>
        <div>
          <h2 className="text-base font-bold text-slate-950">新增入库批次</h2>
          <p className="text-sm text-slate-500">同一物品可按不同过期日分别入库。</p>
        </div>
      </div>

      <div className="mt-5 grid gap-4">
        <FormField label="物品" error={fieldError("itemId", formErrorField, formErrorMessage)}>
          <select name="itemId" defaultValue={selectedItem?.id} required className={fieldClass}>
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}（当前 {formatQuantity(item.totalQuantity, item.defaultUnit)}）
              </option>
            ))}
          </select>
        </FormField>

        <div className="grid grid-cols-2 gap-3">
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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
  );
}

export function ConsumeForm({
  items,
  cats,
  selectedItemId,
  permissions,
  formErrorField,
  formErrorMessage,
}: {
  items: InventoryItemCard[];
  cats: CatOption[];
  selectedItemId?: string;
  permissions: InventoryPermissionFlags;
  formErrorField?: string;
  formErrorMessage?: string;
}) {
  if (!permissions.canConsume) {
    return <ReadOnlyNotice title="当前账号只能查看" description="viewer 无法记录消耗，请联系屋主或管理员调整权限。" />;
  }

  if (items.length === 0) {
    return <ReadOnlyNotice title="没有可消耗库存" description="当前没有正数库存，请先记录入库。" />;
  }

  return (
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
          <select name="itemId" defaultValue={selectedItemId ?? items[0]?.id} required className={fieldClass}>
            {items.map((item) => (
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
  );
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
    <label className="grid gap-2 text-sm font-semibold text-slate-700">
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
  "min-h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base text-slate-950 outline-none focus:border-slate-400 disabled:opacity-60";
