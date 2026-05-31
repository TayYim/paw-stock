import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { and, eq, isNull } from "drizzle-orm";
import type { NextRequest } from "next/server";

import { db } from "@/db/client";
import { cats, items } from "@/db/schema";
import { env } from "@/lib/env";
import { getUserContext } from "@/lib/session";
import { parseStoredUploadPath } from "@/app/api/upload/helpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const privateImageHeaders = {
  "Cache-Control": "private, max-age=300",
};

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

export async function GET(_request: NextRequest, { params }: RouteContext) {
  const context = await getUserContext();
  if (!context) {
    return json({ error: "请先登录" }, 401);
  }

  const { path } = await params;
  const parsed = parseStoredUploadPath(path.join("/"));
  if (!parsed.ok || parsed.householdId !== context.household.id) {
    return json({ error: parsed.ok ? "无权访问该图片" : parsed.error }, parsed.ok ? 403 : 404);
  }

  const exists = await targetExists({
    householdId: context.household.id,
    target: parsed.target,
  });
  if (!exists) {
    return json({ error: "图片所属记录不存在或无权访问" }, 404);
  }

  try {
    const bytes = await readFile(join(env.UPLOAD_DIR, parsed.storedPath));
    return new Response(bytes, {
      status: 200,
      headers: {
        ...privateImageHeaders,
        "Content-Type": parsed.mimeType,
      },
    });
  } catch {
    return json({ error: "图片不存在" }, 404);
  }
}

async function targetExists(input: {
  householdId: string;
  target: { type: "cat" | "item"; id: string };
}) {
  if (input.target.type === "cat") {
    const [cat] = await db
      .select({ id: cats.id })
      .from(cats)
      .where(
        and(
          eq(cats.id, input.target.id),
          eq(cats.householdId, input.householdId),
          isNull(cats.deletedAt),
        ),
      )
      .limit(1);

    return Boolean(cat);
  }

  const [item] = await db
    .select({ id: items.id })
    .from(items)
    .where(
      and(
        eq(items.id, input.target.id),
        eq(items.householdId, input.householdId),
        isNull(items.deletedAt),
      ),
    )
    .limit(1);

  return Boolean(item);
}

function json(body: { error: string }, status: number) {
  return Response.json(body, {
    status,
    headers: privateImageHeaders,
  });
}
