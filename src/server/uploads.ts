import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { env } from "@/lib/env";
import {
  buildUploadRelativePath,
  validateImageUpload,
  validateImageUploadMetadata,
  type UploadTarget,
} from "@/app/api/upload/helpers";

export type SavedUpload = {
  path: string;
  mimeType: string;
  size: number;
};

export function hasUploadFile(value: unknown): value is File {
  return value instanceof File && value.size > 0;
}

export async function saveImageUpload(input: {
  householdId: string;
  target: UploadTarget;
  file: File;
}): Promise<SavedUpload> {
  const metadata = validateImageUploadMetadata({
    declaredType: input.file.type,
    size: input.file.size,
  });
  if (!metadata.ok) {
    throw new Error(metadata.error);
  }

  const bytes = new Uint8Array(await input.file.arrayBuffer());
  const validation = validateImageUpload({
    declaredType: input.file.type,
    size: input.file.size,
    bytes,
  });

  if (!validation.ok) {
    throw new Error(validation.error);
  }

  const fileName = `${randomUUID()}.${validation.extension}`;
  const relativePath = buildUploadRelativePath({
    householdId: input.householdId,
    target: input.target,
    fileName,
  });

  await mkdir(join(env.UPLOAD_DIR, "households", input.householdId, `${input.target.type}s`, input.target.id), {
    recursive: true,
  });
  await writeFile(join(env.UPLOAD_DIR, relativePath), bytes);

  return {
    path: relativePath,
    mimeType: validation.mimeType,
    size: input.file.size,
  };
}
