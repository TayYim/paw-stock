export type CustomFieldType =
  | "text"
  | "number"
  | "date"
  | "boolean"
  | "select"
  | "multi_select"
  | "rating";

export type CustomFieldDefinition = {
  key: string;
  label: string;
  fieldType: CustomFieldType;
  required: boolean;
  active: boolean;
  options: { choices?: string[]; min?: number; max?: number; step?: number } | null;
};

export type CustomFieldValidationResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; errors: Record<string, string> };

export function validateCustomFields(
  definitions: CustomFieldDefinition[],
  values: Record<string, unknown>,
): CustomFieldValidationResult {
  const errors: Record<string, string> = {};
  const data: Record<string, unknown> = { ...values };

  for (const definition of definitions) {
    if (!definition.active) {
      continue;
    }

    const value = values[definition.key];
    const missing =
      value === undefined ||
      value === null ||
      value === "" ||
      (Array.isArray(value) && value.length === 0);
    if (definition.required && missing) {
      errors[definition.key] = `${definition.label}为必填项`;
      continue;
    }
    if (missing) {
      delete data[definition.key];
      continue;
    }

    const coerced = coerceCustomFieldValue(definition, value);
    if (!coerced.ok) {
      errors[definition.key] = coerced.error;
      continue;
    }
    data[definition.key] = coerced.value;
  }

  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, data };
}

export function mergeStoredCustomFieldValues(
  definitions: CustomFieldDefinition[],
  activeValues: Record<string, unknown>,
  storedValues?: Record<string, unknown> | null,
) {
  const activeKeys = new Set(
    definitions.filter((definition) => definition.active).map((definition) => definition.key),
  );
  const merged: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(storedValues ?? {})) {
    if (!activeKeys.has(key)) {
      merged[key] = value;
    }
  }

  for (const [key, value] of Object.entries(activeValues)) {
    if (activeKeys.has(key)) {
      merged[key] = value;
    }
  }

  return merged;
}

function coerceCustomFieldValue(
  definition: CustomFieldDefinition,
  value: unknown,
): { ok: true; value: unknown } | { ok: false; error: string } {
  switch (definition.fieldType) {
    case "text":
      return { ok: true, value: String(value) };
    case "number": {
      const numberValue = typeof value === "number" ? value : Number(value);
      return Number.isFinite(numberValue)
        ? { ok: true, value: numberValue }
        : { ok: false, error: `${definition.label}必须是数字` };
    }
    case "date":
      return typeof value === "string" && isStrictIsoDate(value)
        ? { ok: true, value }
        : { ok: false, error: `${definition.label}必须是日期` };
    case "boolean":
      if (typeof value === "boolean") return { ok: true, value };
      if (value === "true" || value === "on" || value === "1") return { ok: true, value: true };
      if (value === "false" || value === "0") return { ok: true, value: false };
      return { ok: false, error: `${definition.label}必须是布尔值` };
    case "select": {
      const choices = definition.options?.choices ?? [];
      return typeof value === "string" && choices.includes(value)
        ? { ok: true, value }
        : { ok: false, error: `${definition.label}必须是可选项之一` };
    }
    case "multi_select": {
      const choices = definition.options?.choices ?? [];
      const selected = Array.isArray(value) ? value : [value];
      const valid = selected.every((entry) => typeof entry === "string" && choices.includes(entry));
      return valid
        ? { ok: true, value: selected }
        : { ok: false, error: `${definition.label}包含无效选项` };
    }
    case "rating": {
      const rating = typeof value === "number" ? value : Number(value);
      const options = ratingOptions(definition);
      return Number.isFinite(rating) &&
        rating >= options.min &&
        rating <= options.max &&
        isAlignedToStep(rating, options.min, options.step)
        ? { ok: true, value: rating }
        : { ok: false, error: ratingError(definition.label, options) };
    }
  }
}

function ratingOptions(definition: CustomFieldDefinition) {
  const min = finiteNumber(definition.options?.min) ?? 1;
  const max = finiteNumber(definition.options?.max) ?? 5;
  const step = positiveNumber(definition.options?.step) ?? 1;
  return min <= max ? { min, max, step } : { min: 1, max: 5, step: 1 };
}

function finiteNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function positiveNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined;
}

function isAlignedToStep(value: number, min: number, step: number) {
  const quotient = (value - min) / step;
  return Math.abs(quotient - Math.round(quotient)) < 1e-9;
}

function ratingError(label: string, options: { min: number; max: number; step: number }) {
  const range = `${formatNumber(options.min)}-${formatNumber(options.max)}`;
  const step = formatNumber(options.step);
  return options.step === 1 ? `${label}必须是 ${range}` : `${label}必须是 ${range}，步长 ${step}`;
}

function formatNumber(value: number) {
  return Number.isInteger(value) ? String(value) : String(value).replace(/0+$/, "").replace(/\.$/, "");
}

function isStrictIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
