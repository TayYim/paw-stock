import Link from "next/link";
import { ArrowLeft, PackagePlus } from "lucide-react";

import { NewItemForm } from "@/components/items/item-forms";
import type {
  InventoryCustomFieldDefinition,
  InventoryPermissionFlags,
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

export function InboundQuickCreateItem({
  categories,
  locations,
  customFields,
  permissions,
  defaultBarcode,
  mode = "prompt",
}: {
  categories: CategoryOption[];
  locations: LocationOption[];
  customFields: InventoryCustomFieldDefinition[];
  permissions: InventoryPermissionFlags;
  defaultBarcode?: string;
  defaultOpen?: boolean;
  mode?: "prompt" | "new";
}) {
  if (!permissions.canManageItems) return null;

  if (mode === "new") {
    return (
      <section className="grid gap-3" aria-labelledby="inbound-new-item-title">
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-700">
              <PackagePlus className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <h2 id="inbound-new-item-title" className="text-base font-bold text-slate-950">
                新建物品，再继续入库
              </h2>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                保存后会自动回到入库页，并选中新建的物品。
              </p>
            </div>
          </div>
          <Link
            href="/app/inbound"
            className="mt-3 inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-white px-3 text-sm font-semibold text-emerald-800"
          >
            <ArrowLeft className="size-4" aria-hidden />
            返回已有物品入库
          </Link>
        </div>
        <NewItemForm
          categories={categories}
          locations={locations}
          customFields={customFields}
          permissions={permissions}
          defaultBarcode={defaultBarcode}
          redirectTo="inbound"
        />
      </section>
    );
  }

  const href = defaultBarcode
    ? `/app/inbound?mode=new&barcode=${encodeURIComponent(defaultBarcode)}`
    : "/app/inbound?mode=new";

  return (
    <section
      className="rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 shadow-sm"
      aria-labelledby="inbound-missing-item-title"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-amber-700">
            <PackagePlus className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 id="inbound-missing-item-title" className="text-base font-bold text-slate-950">
              找不到要入库的物品？
            </h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              先创建物品主数据，保存后再补数量、日期和存放位置。
            </p>
          </div>
        </div>
        <Link
          href={href}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 text-sm font-semibold text-white"
        >
          <PackagePlus className="size-4" aria-hidden />
          新建物品并继续入库
        </Link>
      </div>
    </section>
  );
}
