import { beforeEach, describe, expect, it, vi } from "vitest";

const ids = {
  household: "00000000-0000-4000-8000-000000000001",
  otherHousehold: "00000000-0000-4000-8000-000000000002",
  user: "user-a",
  cat: "00000000-0000-4000-8000-000000000101",
};

const mocks = vi.hoisted(() => {
  const state: {
    selectResult: Record<string, unknown>[];
  } = {
    selectResult: [],
  };

  const limit = vi.fn(async () => state.selectResult);
  const where = vi.fn(() => ({ limit }));
  const from = vi.fn(() => ({ where }));
  const select = vi.fn(() => ({ from }));

  return {
    state,
    db: { select },
    getUserContext: vi.fn(),
    readFile: vi.fn(),
  };
});

vi.mock("node:fs/promises", () => ({ readFile: mocks.readFile }));
vi.mock("@/db/client", () => ({ db: mocks.db }));
vi.mock("@/lib/env", () => ({ env: { UPLOAD_DIR: "/tmp/paw-stock-uploads" } }));
vi.mock("@/lib/session", () => ({ getUserContext: mocks.getUserContext }));

import { GET } from "@/app/api/uploads/[...path]/route";

describe("private upload serving route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.state.selectResult = [{ id: ids.cat }];
    mocks.readFile.mockResolvedValue(pngBytes());
    mocks.getUserContext.mockResolvedValue({
      user: { id: ids.user },
      household: { id: ids.household },
      role: "owner",
    });
  });

  it("serves an existing same-household image with private caching", async () => {
    const storedPath = `households/${ids.household}/cats/${ids.cat}/photo.png`;

    const response = await GET(request(), routeContext(storedPath));

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/png");
    expect(response.headers.get("Cache-Control")).toBe("private, max-age=300");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(pngBytes());
    expect(mocks.readFile).toHaveBeenCalledWith(`/tmp/paw-stock-uploads/${storedPath}`);
  });

  it("rejects unauthenticated, cross-household, and invalid upload paths", async () => {
    mocks.getUserContext.mockResolvedValueOnce(null);
    await expect(GET(request(), routeContext(`households/${ids.household}/cats/${ids.cat}/photo.png`))).resolves.toMatchObject({
      status: 401,
    });

    await expect(
      GET(
        request(),
        routeContext(`households/${ids.otherHousehold}/cats/${ids.cat}/photo.png`),
      ),
    ).resolves.toMatchObject({ status: 403 });

    await expect(GET(request(), routeContext("../secret.png"))).resolves.toMatchObject({
      status: 404,
    });

    expect(mocks.db.select).not.toHaveBeenCalled();
    expect(mocks.readFile).not.toHaveBeenCalled();
  });

  it("returns 404 when the target record or stored file is missing", async () => {
    const storedPath = `households/${ids.household}/cats/${ids.cat}/photo.png`;

    mocks.state.selectResult = [];
    await expect(GET(request(), routeContext(storedPath))).resolves.toMatchObject({ status: 404 });
    expect(mocks.readFile).not.toHaveBeenCalled();

    mocks.state.selectResult = [{ id: ids.cat }];
    mocks.readFile.mockRejectedValue(new Error("missing"));
    await expect(GET(request(), routeContext(storedPath))).resolves.toMatchObject({ status: 404 });
  });
});

function routeContext(storedPath: string) {
  return {
    params: Promise.resolve({ path: storedPath.split("/") }),
  };
}

function request() {
  return new Request("http://localhost/api/uploads/photo.png") as Parameters<typeof GET>[0];
}

function pngBytes() {
  return new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
}
