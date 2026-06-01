import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  env: {
    UPLOAD_DIR: "",
  },
}));

vi.mock("@/lib/env", () => ({ env: mocks.env }));

import { MAX_UPLOAD_BYTES } from "@/app/api/upload/helpers";
import { saveImageUpload } from "@/server/uploads";

const ids = {
  household: "00000000-0000-4000-8000-000000000001",
  cat: "00000000-0000-4000-8000-000000000101",
};

describe("upload storage persistence", () => {
  let uploadDir: string;

  beforeEach(async () => {
    uploadDir = await mkdtemp(join(tmpdir(), "paw-stock-upload-test-"));
    mocks.env.UPLOAD_DIR = uploadDir;
  });

  afterEach(async () => {
    await rm(uploadDir, { recursive: true, force: true });
  });

  it("persists valid image bytes under a relative household-scoped path", async () => {
    const bytes = pngBytes();

    const saved = await saveImageUpload({
      householdId: ids.household,
      target: { type: "cat", id: ids.cat },
      file: new File([bytes], "avatar.png", { type: "image/png" }),
    });

    expect(saved).toMatchObject({
      mimeType: "image/png",
      size: bytes.byteLength,
    });
    expect(saved.path).toMatch(
      new RegExp(`^households/${ids.household}/cats/${ids.cat}/[0-9a-f-]{36}\\.png$`),
    );
    expect(isAbsolute(saved.path)).toBe(false);
    expect(saved.path).not.toContain(uploadDir);

    const written = await readFile(join(uploadDir, saved.path));
    expect([...written]).toEqual([...bytes]);
  });

  it("rejects invalid image MIME or signature before writing files", async () => {
    await expect(
      saveImageUpload({
        householdId: ids.household,
        target: { type: "cat", id: ids.cat },
        file: new File([pngBytes()], "avatar.svg", { type: "image/svg+xml" }),
      }),
    ).rejects.toThrow("只支持 JPG、PNG、WebP 或 GIF 图片");
    await expect(listStoredFiles(uploadDir)).resolves.toEqual([]);

    await expect(
      saveImageUpload({
        householdId: ids.household,
        target: { type: "cat", id: ids.cat },
        file: new File([new Uint8Array([1, 2, 3, 4])], "avatar.png", { type: "image/png" }),
      }),
    ).rejects.toThrow("图片内容与文件类型不匹配");
    await expect(listStoredFiles(uploadDir)).resolves.toEqual([]);
  });

  it("rejects oversized images before reading file bytes", async () => {
    const arrayBuffer = vi.fn(async () => {
      throw new Error("oversized image bytes should not be read");
    });

    await expect(
      saveImageUpload({
        householdId: ids.household,
        target: { type: "cat", id: ids.cat },
        file: {
          type: "image/png",
          size: MAX_UPLOAD_BYTES + 1,
          arrayBuffer,
        } as unknown as File,
      }),
    ).rejects.toThrow("图片不能超过 5MB");

    expect(arrayBuffer).not.toHaveBeenCalled();
    await expect(listStoredFiles(uploadDir)).resolves.toEqual([]);
  });
});

function pngBytes() {
  return new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
}

async function listStoredFiles(dir: string, prefix = ""): Promise<string[]> {
  const entries = await readdir(join(dir, prefix), { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const path = join(prefix, entry.name);
      if (entry.isDirectory()) return listStoredFiles(dir, path);
      return [path];
    }),
  );

  return files.flat().sort();
}
