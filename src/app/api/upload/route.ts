import { and, eq, isNull } from "drizzle-orm";
import type { NextRequest } from "next/server";

import { db } from "@/db/client";
import { cats, items } from "@/db/schema";
import { can } from "@/lib/permissions";
import { getUserContext } from "@/lib/session";
import { saveImageUpload } from "@/server/uploads";

import {
  getUploadPermission,
  isUploadRequestTooLarge,
  parseUploadTarget,
  uploadTooLargeError,
  type UploadTarget,
} from "./helpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStoreHeaders = {
  "Cache-Control": "no-store, private",
};

export async function POST(request: NextRequest) {
  const context = await getUserContext();
  if (!context) {
    return json({ error: "请先登录" }, 401);
  }

  if (isUploadRequestTooLarge(request.headers.get("content-length"))) {
    return json({ error: uploadTooLargeError() }, 413);
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return json({ error: "请使用 multipart/form-data 上传图片" }, 400);
  }
  const target = parseUploadTarget({
    targetType: formData.get("targetType"),
    targetId: formData.get("targetId"),
    entityType: formData.get("entityType"),
    entityId: formData.get("entityId"),
  });

  if (!target.ok) {
    return json({ error: target.error }, 400);
  }

  const permission = getUploadPermission(target.target.type);
  if (!can(context.role, permission)) {
    return json({ error: "无权限上传该照片" }, 403);
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return json({ error: "请选择要上传的图片" }, 400);
  }

  const exists = await targetExists({
    householdId: context.household.id,
    target: target.target,
  });
  if (!exists) {
    return json({ error: "照片所属记录不存在或无权访问" }, 404);
  }

  let saved;
  try {
    saved = await saveImageUpload({
      householdId: context.household.id,
      target: target.target,
      file,
    });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "图片上传失败" }, 400);
  }

  await updatePhotoPath({
    householdId: context.household.id,
    target: target.target,
    relativePath: saved.path,
  });

  return Response.json(
    saved,
    {
      status: 201,
      headers: noStoreHeaders,
    },
  );
}

async function targetExists(input: { householdId: string; target: UploadTarget }) {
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

async function updatePhotoPath(input: {
  householdId: string;
  target: UploadTarget;
  relativePath: string;
}) {
  if (input.target.type === "cat") {
    await db
      .update(cats)
      .set({ photoPath: input.relativePath, updatedAt: new Date() })
      .where(and(eq(cats.id, input.target.id), eq(cats.householdId, input.householdId)));
    return;
  }

  await db
    .update(items)
    .set({ photoPath: input.relativePath, updatedAt: new Date() })
    .where(and(eq(items.id, input.target.id), eq(items.householdId, input.householdId)));
}

function json(body: { error: string }, status: number) {
  return Response.json(body, {
    status,
    headers: noStoreHeaders,
  });
}
