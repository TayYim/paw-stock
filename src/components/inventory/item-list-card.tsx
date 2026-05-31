import { Package } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { ItemCard } from "@/components/ui/card";

export function InventoryItemCard({
  item,
}: {
  item: {
    id: string;
    name: string;
    brand: string | null;
    spec: string | null;
    defaultUnit: string;
    categoryName: string;
    currentQuantity: string;
    earliestExpirationDate: string | null;
    locations: string | null;
    lowStock: { isLow: boolean; reason: "out_of_stock" | "low_stock" | null };
    expiration: { status: "none" | "expired" | "expiring" | "normal"; daysUntilExpiration: number | null };
  };
}) {
  return (
    <ItemCard
      href={`/app/items/${item.id}`}
      title={item.name}
      eyebrow={item.categoryName}
      meta={[item.brand, item.spec, item.locations].filter(Boolean).join(" · ")}
      badges={
        <>
          <Badge tone="blue">
            <Package className="mr-1 h-3 w-3" />
            {item.currentQuantity} {item.defaultUnit}
          </Badge>
          {item.lowStock.isLow ? <Badge tone={item.lowStock.reason === "out_of_stock" ? "destructive" : "orange"}>低库存</Badge> : null}
          {item.expiration.status === "expired" ? <Badge tone="destructive">已过期</Badge> : null}
          {item.expiration.status === "expiring" ? <Badge tone="amber">临期</Badge> : null}
        </>
      }
    />
  );
}
