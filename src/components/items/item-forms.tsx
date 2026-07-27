import Link from "next/link";
import type { ReactNode } from "react";
import { Archive, PackagePlus, Save } from "lucide-react";

import { CustomFieldsEditor } from "@/components/settings/custom-fields-editor";
import { BarcodeBindForm } from "@/components/inventory/barcode-bind-form";
import { getUploadUrl } from "@/app/api/upload/helpers";
import {
  archiveItemAction,
  createItemAction,
  updateItemAction,
} from "@/server/actions/inventory";
import type {
  InventoryCustomFieldDefinition,
  InventoryPermissionFlags,
  ItemDetail,
} from "@/server/queries/inventory";

type CategoryOption = {
  id: string;
  name: string;
  icon: string | null;
};

type LocationOption = {
  id: string;
  name: string;
  description: string | null;
};

export function NewItemForm({
  categories,
  locations,
  customFields,
  permissions,
  defaultBarcode,
  redirectTo = "item",
}: {
  categories: CategoryOption[];
  locations: LocationOption[];
  customFields: InventoryCustomFieldDefinition[];
  permissions: InventoryPermissionFlags;
  defaultBarcode?: string;
  redirectTo?: "item" | "inbound";
}) {
  if (!permissions.canManageItems) {
    return <ReadonlyPanel title="当前账号不能新增物品" description="只读账号和普通成员不能维护物品主数据。" />;
  }

  return (
    <form action={createItemAction} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <input type="hidden" name="redirectTo" value={redirectTo} />
      <div className="flex items-center gap-3">
        <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
          <PackagePlus className="size-5" />
        </span>
        <div>
          <h2 className="text-base font-bold text-slate-950">物品主数据</h2>
          <p className="text-sm text-slate-500">库存归零后，物品和猫咪偏好仍会保留。</p>
        </div>
      </div>

      <div className="mt-5 grid gap-4">
        <FormField label="物品名称">
          <input name="name" required placeholder="例如 鸡肉主食罐" className={fieldClass} />
        </FormField>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="分类">
            {categories.length > 0 ? (
              <select name="categoryId" required className={fieldClass}>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.icon ? `${category.icon} ` : ""}
                    {category.name}
                  </option>
                ))}
              </select>
            ) : (
              <div className="grid gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-3 text-sm text-emerald-800">
                <input type="hidden" name="categoryId" value="" />
                <span className="font-semibold">默认分类</span>
                <span className="leading-5">保存时会自动创建，之后可在设置中改名或新增分类。</span>
              </div>
            )}
          </FormField>
          <FormField label="默认单位">
            <input name="defaultUnit" required placeholder="罐 / 袋 / kg" className={fieldClass} />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="品牌">
            <input name="brand" placeholder="可选" className={fieldClass} />
          </FormField>
          <FormField label="规格">
            <input name="spec" placeholder="例如 85g x 24" className={fieldClass} />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="低库存阈值">
            <input name="lowStockThreshold" inputMode="decimal" placeholder="例如 6" className={fieldClass} />
          </FormField>
          <FormField label="默认位置">
            <select name="defaultLocationId" defaultValue="" className={fieldClass}>
              <option value="">暂不指定</option>
              {locations.map((location) => (
                <option key={location.id} value={location.id}>
                  {location.name}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        <FormField label="包装条码">
          <input
            name="barcode"
            inputMode="numeric"
            defaultValue={defaultBarcode ?? ""}
            placeholder="扫码或手动输入"
            className={fieldClass}
          />
        </FormField>

        <FormField label="物品照片">
          <input
            name="photoFile"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className={fieldClass}
          />
        </FormField>

        <label className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3 text-sm font-semibold text-slate-700">
          <input type="hidden" name="trackExpiration" value="off" />
          <input name="trackExpiration" type="checkbox" defaultChecked className="size-5 accent-slate-950" />
          跟踪过期日期
        </label>

        <FormField label="备注">
          <textarea
            name="notes"
            rows={4}
            placeholder="适口性、禁忌、购买渠道等"
            className={`${fieldClass} resize-none py-3`}
          />
        </FormField>

        <CustomFieldsEditor definitions={customFields} />
        <button className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 text-base font-semibold text-white">
          <Save className="size-5" />
          创建物品
        </button>
      </div>
    </form>
  );
}

export function ItemManagementForms({
  item,
  categories,
  locations,
  customFields,
  permissions,
}: {
  item: ItemDetail;
  categories: CategoryOption[];
  locations: LocationOption[];
  customFields: InventoryCustomFieldDefinition[];
  permissions: InventoryPermissionFlags;
}) {
  if (!permissions.canManageItems) {
    return <ReadonlyPanel title="当前账号不能编辑物品" description="这个页面只对屋主和管理员开放。" />;
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="text-base font-bold text-slate-950">编辑资料</h2>
        <p className="mt-1 text-sm leading-6 text-slate-500">
          修改名称、分类、默认位置、低库存阈值和物品自定义字段。
        </p>
        <form action={updateItemAction} className="mt-4 grid gap-4">
          <input type="hidden" name="itemId" value={item.id} />
          <input type="hidden" name="photoPath" value={item.photoPath ?? ""} />
          <FormField label="物品名称">
            <input name="name" required defaultValue={item.name} className={fieldClass} />
          </FormField>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="分类">
              <select name="categoryId" required defaultValue={item.categoryId} className={fieldClass}>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.icon ? `${category.icon} ` : ""}
                    {category.name}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="默认单位">
              <input name="defaultUnit" required defaultValue={item.defaultUnit} className={fieldClass} />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="品牌">
              <input name="brand" defaultValue={item.brand ?? ""} className={fieldClass} />
            </FormField>
            <FormField label="规格">
              <input name="spec" defaultValue={item.spec ?? ""} className={fieldClass} />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="低库存阈值">
              <input
                name="lowStockThreshold"
                inputMode="decimal"
                defaultValue={item.lowStockThreshold ?? ""}
                className={fieldClass}
              />
            </FormField>
            <FormField label="默认位置">
              <select name="defaultLocationId" defaultValue={item.defaultLocationId ?? ""} className={fieldClass}>
                <option value="">暂不指定</option>
                {locations.map((location) => (
                  <option key={location.id} value={location.id}>
                    {location.name}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <label className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3 text-sm font-semibold text-slate-700">
            <input type="hidden" name="trackExpiration" value="off" />
            <input
              name="trackExpiration"
              type="checkbox"
              defaultChecked={item.trackExpiration}
              className="size-5 accent-slate-950"
            />
            跟踪过期日期
          </label>

          <FormField label="备注">
            <textarea
              name="notes"
              rows={4}
              defaultValue={item.notes ?? ""}
              className={`${fieldClass} resize-none py-3`}
            />
          </FormField>

          <FormField label="物品照片">
            <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <PhotoPreview path={item.photoPath} fallback={item.name} />
              <input
                name="photoFile"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className={fieldClass}
              />
            </div>
          </FormField>

          <CustomFieldsEditor definitions={customFields} initialValues={item.customFields} />
          <button className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 text-base font-semibold text-white">
            <Save className="size-5" />
            保存资料
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-700">
            <Save className="size-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-950">绑定新条码</h2>
            <p className="text-sm text-slate-500">同一物品可以绑定多个包装条码，支持摄像头扫描。</p>
          </div>
        </div>
        <div className="mt-4">
          <BarcodeBindForm itemId={item.id} />
        </div>
      </section>

      <section className="rounded-2xl border border-red-100 bg-red-50 p-4">
        <h2 className="text-base font-bold text-red-800">归档物品</h2>
        <p className="mt-1 text-sm leading-6 text-red-700">
          归档后不再出现在库存列表，但历史库存流水和猫咪偏好会保留。
        </p>
        <form action={archiveItemAction} className="mt-4">
          <input type="hidden" name="itemId" value={item.id} />
          <button className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-base font-semibold text-white">
            <Archive className="size-5" />
            归档这个物品
          </button>
        </form>
      </section>

      <Link
        href={`/app/items/${item.id}`}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700"
      >
        返回物品详情
      </Link>
    </div>
  );
}

function ReadonlyPanel({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-bold text-slate-950">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
    </div>
  );
}

function FormField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-2 text-sm font-semibold text-slate-700">
      <span>{label}</span>
      {children}
    </label>
  );
}

const fieldClass =
  "min-h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base text-slate-950 outline-none focus:border-slate-400 disabled:opacity-60";

function PhotoPreview({ path, fallback }: { path: string | null; fallback: string }) {
  const src = getUploadUrl(path);
  if (!src) {
    return (
      <div className="flex h-28 w-28 items-center justify-center rounded-2xl bg-white text-3xl font-bold text-slate-500">
        {fallback.slice(0, 1) || "P"}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={`${fallback} 照片`} className="h-28 w-28 rounded-2xl object-cover" />
  );
}
