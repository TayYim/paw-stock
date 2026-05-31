import { describe, expect, it } from "vitest";

import {
  MAX_UPLOAD_BYTES,
  buildUploadRelativePath,
  getUploadResponseMime,
  getUploadPermission,
  getUploadUrl,
  parseStoredUploadPath,
  parseUploadTarget,
  validateImageUpload,
} from "@/app/api/upload/helpers";
import { can } from "@/lib/permissions";

describe("upload API helpers", () => {
  const catId = "11111111-1111-4111-8111-111111111111";

  it("maps upload targets to the relevant write permission", () => {
    expect(getUploadPermission("cat")).toBe("cats:update");
    expect(getUploadPermission("item")).toBe("items:manage");
    expect(can("owner", getUploadPermission("cat"))).toBe(true);
    expect(can("admin", getUploadPermission("item"))).toBe(true);
    expect(can("member", getUploadPermission("cat"))).toBe(false);
    expect(can("viewer", getUploadPermission("item"))).toBe(false);
  });

  it("parses cat and item targets without accepting arbitrary household data", () => {
    expect(parseUploadTarget({ targetType: "cat", targetId: catId })).toEqual({
      ok: true,
      target: {
        type: "cat",
        id: catId,
      },
    });
    expect(parseUploadTarget({ entityType: "item", entityId: catId })).toEqual({
      ok: true,
      target: {
        type: "item",
        id: catId,
      },
    });
    expect(parseUploadTarget({ targetType: "dog", targetId: catId })).toEqual({
      ok: false,
      error: "仅支持上传猫咪或物品照片",
    });
  });

  it("validates image MIME type, size, and file signature", () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

    expect(
      validateImageUpload({
        declaredType: "image/png",
        size: pngBytes.byteLength,
        bytes: pngBytes,
      }),
    ).toEqual({
      ok: true,
      mimeType: "image/png",
      extension: "png",
    });

    expect(
      validateImageUpload({
        declaredType: "image/png",
        size: 4,
        bytes: new Uint8Array([1, 2, 3, 4]),
      }),
    ).toEqual({
      ok: false,
      error: "图片内容与文件类型不匹配",
    });

    expect(
      validateImageUpload({
        declaredType: "image/png",
        size: MAX_UPLOAD_BYTES + 1,
        bytes: pngBytes,
      }),
    ).toEqual({
      ok: false,
      error: "图片不能超过 5MB",
    });
  });

  it("builds private household-scoped upload paths and URLs", () => {
    const path = buildUploadRelativePath({
      householdId: "22222222-2222-4222-8222-222222222222",
      target: { type: "cat", id: catId },
      fileName: "avatar.png",
    });

    expect(path).toBe(
      "households/22222222-2222-4222-8222-222222222222/cats/11111111-1111-4111-8111-111111111111/avatar.png",
    );
    expect(getUploadUrl(path)).toBe(`/api/uploads/${path}`);
    expect(getUploadResponseMime(path)).toBe("image/png");
  });

  it("parses only safe stored upload paths", () => {
    const parsed = parseStoredUploadPath(
      "households/22222222-2222-4222-8222-222222222222/items/11111111-1111-4111-8111-111111111111/photo.webp",
    );

    expect(parsed).toEqual({
      ok: true,
      storedPath: "households/22222222-2222-4222-8222-222222222222/items/11111111-1111-4111-8111-111111111111/photo.webp",
      householdId: "22222222-2222-4222-8222-222222222222",
      target: { type: "item", id: catId },
      mimeType: "image/webp",
    });

    expect(parseStoredUploadPath("../secret.png")).toEqual({
      ok: false,
      error: "无效的图片路径",
    });
    expect(
      parseStoredUploadPath(
        "households/22222222-2222-4222-8222-222222222222/cats/11111111-1111-4111-8111-111111111111/not-a-pdf.pdf",
      ),
    ).toEqual({
      ok: false,
      error: "不支持的图片格式",
    });
  });
});
