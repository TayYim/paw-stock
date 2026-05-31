import { ShoppingCart } from "lucide-react";

import { AddShoppingItemForm, ShoppingList } from "@/components/shopping/shopping-list";
import {
  AppPageShell,
  Card,
  FlashMessage,
  Pill,
  ReadOnlyNotice,
} from "@/components/settings/app-ui";
import { getShoppingPageData } from "@/server/queries/settings";

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ShoppingPage({ searchParams }: PageProps) {
  const [data, params] = await Promise.all([getShoppingPageData(), searchParams]);
  const neededCount = data.shoppingItems.filter((item) => item.status === "needed").length;

  return (
    <AppPageShell
      title="补货清单"
      eyebrow="Shopping"
      description="把低库存、已用完、临期替换和手动购买计划集中管理。"
    >
      <FlashMessage success={params?.success} error={params?.error} />
      <Card>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-orange-100 text-orange-700">
              <ShoppingCart className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <h2 className="font-bold text-slate-950">待购买 {neededCount} 项</h2>
              <p className="mt-1 text-sm text-slate-500">收到后可在入库时关闭对应补货项。</p>
            </div>
          </div>
          <Pill tone={neededCount > 0 ? "orange" : "green"}>{neededCount > 0 ? "待处理" : "已清空"}</Pill>
        </div>
      </Card>
      {data.canManageShopping ? <AddShoppingItemForm items={data.selectableItems} /> : <ReadOnlyNotice />}
      <ShoppingList shoppingItems={data.shoppingItems} canManage={data.canManageShopping} />
    </AppPageShell>
  );
}
