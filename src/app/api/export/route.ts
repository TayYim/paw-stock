import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";

import { db } from "@/db/client";
import {
  catItemPreferences,
  cats,
  healthEvents,
  items,
  stockLots,
  stockMovements,
} from "@/db/schema";
import { can } from "@/lib/permissions";
import { getUserContext } from "@/lib/session";

import {
  exportFileName,
  filterExportData,
  parseExportRequest,
  toCsv,
  type ExportData,
  type ExportRow,
} from "./helpers";

export const dynamic = "force-dynamic";

const noStoreHeaders = {
  "Cache-Control": "no-store, private",
};

export async function GET(request: NextRequest) {
  const context = await getUserContext();
  if (!context) {
    return json({ error: "请先登录" }, 401);
  }

  if (!can(context.role, "export:run")) {
    return json({ error: "只有 owner 或 admin 可以导出数据" }, 403);
  }

  const parsed = parseExportRequest(request.nextUrl.searchParams);
  if (!parsed.ok) {
    return json({ error: parsed.error }, 400);
  }

  const data = filterExportData(await loadExportData(context.household.id), parsed.table);
  const fileName = exportFileName(parsed.format);

  if (parsed.format === "csv") {
    return new Response(toCsv(data), {
      status: 200,
      headers: {
        ...noStoreHeaders,
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Content-Type": "text/csv; charset=utf-8",
      },
    });
  }

  return new Response(JSON.stringify(data, null, 2), {
    status: 200,
    headers: {
      ...noStoreHeaders,
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}

async function loadExportData(householdId: string): Promise<ExportData> {
  const [
    householdCats,
    householdItems,
    householdStockLots,
    householdStockMovements,
    householdPreferences,
    householdHealthEvents,
  ] = await Promise.all([
    db.select().from(cats).where(eq(cats.householdId, householdId)),
    db.select().from(items).where(eq(items.householdId, householdId)),
    db.select().from(stockLots).where(eq(stockLots.householdId, householdId)),
    db.select().from(stockMovements).where(eq(stockMovements.householdId, householdId)),
    db.select().from(catItemPreferences).where(eq(catItemPreferences.householdId, householdId)),
    db.select().from(healthEvents).where(eq(healthEvents.householdId, householdId)),
  ]);

  return {
    cats: householdCats as ExportRow[],
    items: householdItems as ExportRow[],
    stock_lots: householdStockLots as ExportRow[],
    stock_movements: householdStockMovements as ExportRow[],
    cat_item_preferences: householdPreferences as ExportRow[],
    health_events: householdHealthEvents as ExportRow[],
  };
}

function json(body: { error: string }, status: number) {
  return Response.json(body, {
    status,
    headers: noStoreHeaders,
  });
}
