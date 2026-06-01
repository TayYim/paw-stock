export type CustomFieldDisplayDefinition = {
  key: string;
  label: string;
};

export type CustomFieldDisplayEntry = {
  key: string;
  label: string;
  value: string;
};

export function getCustomFieldDisplayEntries(
  definitions: CustomFieldDisplayDefinition[],
  values: Record<string, unknown> | null | undefined,
): CustomFieldDisplayEntry[] {
  const fieldValues = values ?? {};
  const knownKeys = new Set(definitions.map((definition) => definition.key));
  const definedEntries = definitions.flatMap((definition) => {
    const value = fieldValues[definition.key];
    if (!isDisplayableCustomValue(value)) return [];
    return [
      {
        key: definition.key,
        label: definition.label,
        value: formatCustomFieldValue(value),
      },
    ];
  });
  const historicalEntries = Object.entries(fieldValues)
    .filter(([key, value]) => !knownKeys.has(key) && isDisplayableCustomValue(value))
    .map(([key, value]) => ({
      key,
      label: `历史字段（${key}）`,
      value: formatCustomFieldValue(value),
    }));

  return [...definedEntries, ...historicalEntries];
}

function isDisplayableCustomValue(value: unknown) {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object") return Object.keys(value).length > 0;
  return true;
}

function formatCustomFieldValue(value: unknown): string {
  if (typeof value === "boolean") return value ? "是" : "否";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (Array.isArray(value)) return value.map(formatCustomFieldValue).join("、");
  if (value && typeof value === "object") {
    const values = Object.values(value).map(formatCustomFieldValue).filter(Boolean);
    return values.length > 0 ? values.join("、") : "已填写";
  }
  return String(value);
}
