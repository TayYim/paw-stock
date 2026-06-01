import { z } from "zod";

import type { Permission } from "@/lib/permissions";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_UPLOAD_REQUEST_BYTES = MAX_UPLOAD_BYTES + 64 * 1024;

export type UploadTargetType = "cat" | "item";

export type UploadTarget = {
  type: UploadTargetType;
  id: string;
};

type ParseUploadTargetResult =
  | {
      ok: true;
      target: UploadTarget;
    }
  | {
      ok: false;
      error: string;
    };

type ValidateImageInput = {
  declaredType: string;
  size: number;
  bytes: Uint8Array;
};

type ValidateImageMetadataInput = Omit<ValidateImageInput, "bytes">;

type ValidateImageResult =
  | {
      ok: true;
      mimeType: AllowedImageMime;
      extension: ImageExtension;
    }
  | {
      ok: false;
      error: string;
    };

type ImageExtension = "jpg" | "png" | "webp" | "gif";
type AllowedImageMime = "image/jpeg" | "image/png" | "image/webp" | "image/gif";

const allowedImageTypes: Record<AllowedImageMime, ImageExtension> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

const uploadTargetSchema = z.object({
  targetType: z.enum(["cat", "item"]),
  targetId: z.string().uuid(),
});

const storedUploadPathSchema = z.object({
  householdId: z.string().uuid(),
  targetType: z.enum(["cats", "items"]),
  targetId: z.string().uuid(),
  fileName: z
    .string()
    .min(1)
    .regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]*\.(jpg|png|webp|gif)$/),
});

export function getUploadPermission(targetType: UploadTargetType): Permission {
  return targetType === "cat" ? "cats:update" : "items:manage";
}

export function parseUploadTarget(input: {
  targetType?: unknown;
  targetId?: unknown;
  entityType?: unknown;
  entityId?: unknown;
}): ParseUploadTargetResult {
  const parsed = uploadTargetSchema.safeParse({
    targetType: input.targetType ?? input.entityType,
    targetId: input.targetId ?? input.entityId,
  });

  if (!parsed.success) {
    const targetTypeIssue = parsed.error.issues.find((issue) => issue.path[0] === "targetType");
    return {
      ok: false,
      error: targetTypeIssue ? "仅支持上传猫咪或物品照片" : "请选择有效的照片所属记录",
    };
  }

  return {
    ok: true,
    target: {
      type: parsed.data.targetType,
      id: parsed.data.targetId,
    },
  };
}

export function validateImageUpload(input: ValidateImageInput): ValidateImageResult {
  const metadata = validateImageUploadMetadata(input);
  if (!metadata.ok) return metadata;

  const detectedType = detectImageMime(input.bytes);
  if (detectedType !== input.declaredType) {
    return { ok: false, error: "图片内容与文件类型不匹配" };
  }

  return {
    ok: true,
    mimeType: detectedType,
    extension: allowedImageTypes[detectedType],
  };
}

export function validateImageUploadMetadata(input: ValidateImageMetadataInput): ValidateImageResult {
  if (input.size <= 0) {
    return { ok: false, error: "请选择要上传的图片" };
  }

  if (input.size > MAX_UPLOAD_BYTES) {
    return { ok: false, error: "图片不能超过 5MB" };
  }

  if (!isAllowedImageMime(input.declaredType)) {
    return { ok: false, error: "只支持 JPG、PNG、WebP 或 GIF 图片" };
  }

  return {
    ok: true,
    mimeType: input.declaredType,
    extension: allowedImageTypes[input.declaredType],
  };
}

export function isUploadRequestTooLarge(contentLength: string | null) {
  if (!contentLength) return false;
  const bytes = Number(contentLength);
  if (!Number.isFinite(bytes)) return false;
  return bytes > MAX_UPLOAD_REQUEST_BYTES;
}

export function uploadTooLargeError() {
  return "图片不能超过 5MB";
}

export function buildUploadRelativePath(input: {
  householdId: string;
  target: UploadTarget;
  fileName: string;
}) {
  return [
    "households",
    input.householdId,
    input.target.type === "cat" ? "cats" : "items",
    input.target.id,
    input.fileName,
  ].join("/");
}

export function getUploadUrl(storedPath: string | null | undefined) {
  if (!storedPath) return null;
  const parsed = parseStoredUploadPath(storedPath);
  return parsed.ok ? `/api/uploads/${parsed.storedPath}` : null;
}

export function getUploadResponseMime(storedPath: string): AllowedImageMime | null {
  if (storedPath.endsWith(".jpg")) return "image/jpeg";
  if (storedPath.endsWith(".png")) return "image/png";
  if (storedPath.endsWith(".webp")) return "image/webp";
  if (storedPath.endsWith(".gif")) return "image/gif";
  return null;
}

export function parseStoredUploadPath(storedPath: string):
  | {
      ok: true;
      storedPath: string;
      householdId: string;
      target: UploadTarget;
      mimeType: AllowedImageMime;
    }
  | { ok: false; error: string } {
  if (
    storedPath.includes("..") ||
    storedPath.startsWith("/") ||
    storedPath.includes("\\") ||
    storedPath.includes("//")
  ) {
    return { ok: false, error: "无效的图片路径" };
  }

  const [prefix, householdId, targetType, targetId, fileName, ...extra] = storedPath.split("/");
  if (prefix !== "households" || extra.length > 0) {
    return { ok: false, error: "无效的图片路径" };
  }

  const parsed = storedUploadPathSchema.safeParse({
    householdId,
    targetType,
    targetId,
    fileName,
  });
  if (!parsed.success) {
    const maybeMime = getUploadResponseMime(storedPath);
    return { ok: false, error: maybeMime ? "无效的图片路径" : "不支持的图片格式" };
  }

  const mimeType = getUploadResponseMime(storedPath);
  if (!mimeType) return { ok: false, error: "不支持的图片格式" };

  return {
    ok: true,
    storedPath,
    householdId: parsed.data.householdId,
    target: {
      type: parsed.data.targetType === "cats" ? "cat" : "item",
      id: parsed.data.targetId,
    },
    mimeType,
  };
}

function isAllowedImageMime(value: string): value is AllowedImageMime {
  return Object.hasOwn(allowedImageTypes, value);
}

function detectImageMime(bytes: Uint8Array): AllowedImageMime | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return "image/gif";
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}
