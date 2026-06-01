import { and, eq } from "drizzle-orm";

import { db } from "@/db/client";
import { customFieldDefinitions } from "@/db/schema";
import {
  mergeStoredCustomFieldValues,
  validateCustomFields,
  type CustomFieldDefinition,
  type CustomFieldType,
} from "@/lib/custom-fields";

export async function parseAndValidateCustomFields(
  householdId: string,
  entityType: "cat" | "item" | "stock_lot" | "health_event",
  rawValue: unknown,
  storedValues?: Record<string, unknown> | null,
) {
  const values = parseCustomFieldValue(rawValue instanceof FormData ? rawValue.get("customFields") : rawValue);
  const definitions = await db
    .select({
      key: customFieldDefinitions.key,
      label: customFieldDefinitions.label,
      fieldType: customFieldDefinitions.fieldType,
      required: customFieldDefinitions.required,
      active: customFieldDefinitions.active,
      options: customFieldDefinitions.options,
    })
    .from(customFieldDefinitions)
    .where(
      and(
        eq(customFieldDefinitions.householdId, householdId),
        eq(customFieldDefinitions.entityType, entityType),
      ),
    );

  const normalizedDefinitions = definitions.map((definition) => ({
    ...definition,
    fieldType: definition.fieldType as CustomFieldType,
    options: definition.options as CustomFieldDefinition["options"],
  }));
  const formValues = rawValue instanceof FormData ? parseCustomFieldFormValues(rawValue, normalizedDefinitions) : {};
  const result = validateCustomFields(normalizedDefinitions, { ...values, ...formValues });

  if (!result.ok) {
    throw new Error(Object.values(result.errors).join("；"));
  }

  return mergeStoredCustomFieldValues(normalizedDefinitions, result.data, storedValues);
}

function parseCustomFieldFormValues(formData: FormData, definitions: CustomFieldDefinition[]) {
  const values: Record<string, unknown> = {};

  for (const definition of definitions) {
    if (!definition.active) continue;
    const entries = formData.getAll(customFieldInputName(definition.key)).filter(isStringValue);
    if (entries.length === 0) continue;

    if (definition.fieldType === "multi_select") {
      values[definition.key] = entries.filter((entry) => entry.trim().length > 0);
      continue;
    }

    values[definition.key] = entries.at(-1);
  }

  return values;
}

function parseCustomFieldValue(rawValue: unknown) {
  if (!rawValue || typeof rawValue !== "string" || rawValue.trim().length === 0) return {};
  const parsed: unknown = JSON.parse(rawValue);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("自定义字段格式错误");
  }
  return parsed as Record<string, unknown>;
}

function customFieldInputName(key: string) {
  return `customField:${key}`;
}

function isStringValue(value: FormDataEntryValue): value is string {
  return typeof value === "string";
}
