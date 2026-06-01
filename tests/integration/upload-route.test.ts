import { beforeEach, describe, expect, it, vi } from "vitest";

const ids = {
  household: "00000000-0000-4000-8000-000000000001",
  user: "user-a",
  cat: "00000000-0000-4000-8000-000000000101",
};

const mocks = vi.hoisted(() => {
  const state: {
    selectResult: Record<string, unknown>[];
    updateValues?: Record<string, unknown>;
  } = {
    selectResult: [],
  };

  const limit = vi.fn(async () => state.selectResult);
  const where = vi.fn(() => ({ limit }));
  const from = vi.fn(() => ({ where }));
  const select = vi.fn(() => ({ from }));
  const updateWhere = vi.fn(async () => []);
  const set = vi.fn((values: Record<string, unknown>) => {
    state.updateValues = values;
    return { where: updateWhere };
  });
  const update = vi.fn(() => ({ set }));

  return {
    state,
    db: { select, update },
    getUserContext: vi.fn(),
    saveImageUpload: vi.fn(),
  };
});

vi.mock("@/db/client", () => ({ db: mocks.db }));
vi.mock("@/lib/session", () => ({ getUserContext: mocks.getUserContext }));
vi.mock("@/server/uploads", () => ({ saveImageUpload: mocks.saveImageUpload }));

import { POST } from "@/app/api/upload/route";

describe("upload API route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.state.selectResult = [{ id: ids.cat }];
    mocks.state.updateValues = undefined;
    mocks.getUserContext.mockResolvedValue({
      user: { id: ids.user },
      household: { id: ids.household },
      role: "owner",
    });
    mocks.saveImageUpload.mockResolvedValue({
      path: `households/${ids.household}/cats/${ids.cat}/photo.png`,
      mimeType: "image/png",
      size: pngBytes().byteLength,
    });
  });

  it("stores an uploaded cat image and updates the household-scoped photo path", async () => {
    const response = await POST(uploadRequest());

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toMatchObject({
      path: `households/${ids.household}/cats/${ids.cat}/photo.png`,
      mimeType: "image/png",
    });
    expect(mocks.saveImageUpload).toHaveBeenCalledWith(
      expect.objectContaining({
        householdId: ids.household,
        target: { type: "cat", id: ids.cat },
      }),
    );
    expect(mocks.state.updateValues).toMatchObject({
      photoPath: `households/${ids.household}/cats/${ids.cat}/photo.png`,
    });
  });

  it("rejects unauthenticated, unauthorized, and missing-target uploads", async () => {
    mocks.getUserContext.mockResolvedValueOnce(null);
    await expect(POST(uploadRequest())).resolves.toMatchObject({ status: 401 });

    mocks.getUserContext.mockResolvedValueOnce({
      user: { id: ids.user },
      household: { id: ids.household },
      role: "viewer",
    });
    await expect(POST(uploadRequest())).resolves.toMatchObject({ status: 403 });

    mocks.state.selectResult = [];
    await expect(POST(uploadRequest())).resolves.toMatchObject({ status: 404 });
  });

  it("rejects oversized upload requests before parsing multipart data", async () => {
    const response = await POST(
      new Request("http://localhost/api/upload", {
        method: "POST",
        headers: {
          "content-length": String(6 * 1024 * 1024),
          "content-type": "multipart/form-data; boundary=paw-stock-test",
        },
        body: "this body should not be parsed",
      }) as Parameters<typeof POST>[0],
    );

    expect(response.status).toBe(413);
    await expect(response.json()).resolves.toEqual({ error: "图片不能超过 5MB" });
    expect(mocks.db.select).not.toHaveBeenCalled();
    expect(mocks.saveImageUpload).not.toHaveBeenCalled();
  });
});

function uploadRequest() {
  const formData = new FormData();
  formData.set("targetType", "cat");
  formData.set("targetId", ids.cat);
  formData.set("file", new File([pngBytes()], "photo.png", { type: "image/png" }));
  return new Request("http://localhost/api/upload", {
    method: "POST",
    body: formData,
  }) as Parameters<typeof POST>[0];
}

function pngBytes() {
  return new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
}
