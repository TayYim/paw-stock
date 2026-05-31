import Link from "next/link";

import {
  Card,
  EmptyState,
  Field,
  Pill,
  SubmitButton,
  formatDate,
  inputClass,
  textareaClass,
} from "@/components/settings/app-ui";
import { addShoppingItemAction, updateShoppingStatusAction } from "@/server/actions/shopping";

const reasonLabels = {
  low_stock: "低库存",
  out_of_stock: "已用完",
  manual: "手动添加",
  expiring: "临期替换",
  replacement: "替换购买",
} as const;

const statusLabels = {
  needed: "待购买",
  added: "已加入购物车",
  ordered: "已下单",
  received: "已收到",
  ignored: "暂不处理",
} as const;

const statusTones = {
  needed: "orange",
  added: "blue",
  ordered: "amber",
  received: "green",
  ignored: "slate",
} as const;

type ShoppingItem = {
  id: string;
  itemId: string;
  itemName: string;
  brand: string | null;
  desiredQuantity: string | null;
  unit: string | null;
  reason: keyof typeof reasonLabels;
  status: keyof typeof statusLabels;
  note: string | null;
  createdAt: Date;
};

type ItemOption = {
  id: string;
  name: string;
  brand: string | null;
  defaultUnit: string;
};

export function AddShoppingItemForm({ items }: { items: ItemOption[] }) {
  if (items.length === 0) {
    return <EmptyState title="暂无物品可选" body="请先在库存模块创建物品主数据，再添加补货项。" />;
  }

  return (
    <Card>
      <form action={addShoppingItemAction} className="grid gap-4">
        <Field label="需要购买的物品 *">
          <select className={inputClass} name="itemId" defaultValue={items[0]?.id} required>
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
                {item.brand ? ` · ${item.brand}` : ""}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="期望数量">
            <input className={inputClass} name="desiredQuantity" inputMode="decimal" />
          </Field>
          <Field label="单位">
            <input className={inputClass} name="unit" placeholder={items[0]?.defaultUnit ?? "袋"} />
          </Field>
        </div>
        <Field label="原因">
          <select className={inputClass} name="reason" defaultValue="manual">
            {Object.entries(reasonLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="备注">
          <textarea className={textareaClass} name="note" placeholder="品牌活动、规格、替代品等" />
        </Field>
        <SubmitButton>加入补货清单</SubmitButton>
      </form>
    </Card>
  );
}

export function ShoppingList({
  shoppingItems,
  canManage,
}: {
  shoppingItems: ShoppingItem[];
  canManage: boolean;
}) {
  if (shoppingItems.length === 0) {
    return <EmptyState title="补货清单为空" body="低库存或手动添加的购买计划会出现在这里。" />;
  }

  return (
    <div className="grid gap-3">
      {shoppingItems.map((item) => (
        <Card key={item.id}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-bold text-slate-950">{item.itemName}</h2>
              <p className="mt-1 text-sm text-slate-500">
                {item.brand ?? "未填品牌"} · {formatDate(item.createdAt)}
              </p>
            </div>
            <Pill tone={statusTones[item.status]}>{statusLabels[item.status]}</Pill>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Pill tone="orange">{reasonLabels[item.reason]}</Pill>
            <Pill>
              数量：{item.desiredQuantity ?? "未填"}
              {item.unit ?? ""}
            </Pill>
          </div>
          {item.note ? <p className="mt-3 text-sm leading-6 text-slate-600">{item.note}</p> : null}
          {canManage && item.status === "ordered" ? (
            <Link
              className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white"
              href={`/app/inbound?itemId=${item.itemId}&shoppingListItemId=${item.id}`}
            >
              收到后入库
            </Link>
          ) : null}
          {canManage ? (
            <form action={updateShoppingStatusAction} className="mt-4 grid grid-cols-[1fr_auto] gap-2">
              <input type="hidden" name="shoppingListItemId" value={item.id} />
              <select className={inputClass} name="status" defaultValue={item.status}>
                {Object.entries(statusLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="min-h-12 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white"
              >
                更新
              </button>
            </form>
          ) : null}
        </Card>
      ))}
    </div>
  );
}
