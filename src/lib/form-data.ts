import { z } from "zod";

const fallbackActionError = "操作失败，请检查输入后重试";

export class FormValidationError extends Error {
  constructor(message: string, readonly field?: string) {
    super(message);
    this.name = "FormValidationError";
  }
}

export function formString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export function optionalFormString(formData: FormData, key: string) {
  const value = formString(formData, key);
  return value.length > 0 ? value : undefined;
}

export function formBool(formData: FormData, key: string) {
  const value = formData.get(key);
  return value === "on" || value === "true" || value === "1";
}

export function parseFormData<T extends z.ZodType>(schema: T, formData: FormData): z.infer<T> {
  const result = schema.safeParse(Object.fromEntries(formData.entries()));
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new FormValidationError(formatZodFormError(result.error), firstPathSegment(issue?.path));
  }
  return result.data;
}

function formatZodFormError(error: z.ZodError) {
  const explicitMessage = error.issues.find((issue) => containsChinese(issue.message))?.message;
  return explicitMessage ?? "表单输入无效";
}

function containsChinese(value: string) {
  return /[\u4e00-\u9fff]/.test(value);
}

function firstPathSegment(path: PropertyKey[] | undefined) {
  const [field] = path ?? [];
  return typeof field === "string" ? field : undefined;
}

export function userFacingErrorMessage(error: unknown) {
  if (error instanceof Error && containsChinese(error.message)) {
    return error.message;
  }
  return fallbackActionError;
}

export function messageUrl(
  path: string,
  type: "success" | "error",
  message: string,
  extraParams: Record<string, string | undefined> = {},
) {
  const separator = path.includes("?") ? "&" : "?";
  const extras = Object.entries(extraParams)
    .filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[1].length > 0)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join("&");
  return `${path}${separator}${type}=${encodeURIComponent(message)}${extras ? `&${extras}` : ""}`;
}
