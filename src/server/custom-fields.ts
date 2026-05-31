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
  const values = parseCustomFieldValue(rawValue);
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
  const result = validateCustomFields(normalizedDefinitions, values);

  if (!result.ok) {
    throw new Error(Object.values(result.errors).join("；"));
  }

  return mergeStoredCustomFieldValues(normalizedDefinitions, result.data, storedValues);
}

function parseCustomFieldValue(rawValue: unknown) {
  if (!rawValue || typeof rawValue !== "string" || rawValue.trim().length === 0) return {};
  const parsed: unknown = JSON.parse(rawValue);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("自定义字段格式错误");
  }
  return parsed as Record<string, unknown>;
}
