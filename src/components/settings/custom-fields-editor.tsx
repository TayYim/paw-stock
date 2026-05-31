"use client";

import { useMemo, useState } from "react";

import { Field, inputClass, textareaClass } from "@/components/settings/app-ui";

type CustomFieldDefinition = {
  key: string;
  label: string;
  fieldType: "text" | "number" | "date" | "boolean" | "select" | "multi_select" | "rating";
  options: Record<string, unknown> | null;
  required: boolean;
  active: boolean;
};

type Props = {
  definitions: CustomFieldDefinition[];
  initialValues?: Record<string, unknown> | null;
};

export function CustomFieldsEditor({ definitions, initialValues }: Props) {
  const activeDefinitions = useMemo(
    () => definitions.filter((definition) => definition.active),
    [definitions],
  );
  const [values, setValues] = useState<Record<string, unknown>>(initialValues ?? {});
  const serialized = JSON.stringify(compactValues(values));

  if (activeDefinitions.length === 0) {
    return <input type="hidden" name="customFields" value="{}" />;
  }

  return (
    <div className="grid gap-4">
      <input type="hidden" name="customFields" value={serialized} />
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
        <h2 className="text-sm font-semibold text-slate-950">自定义字段</h2>
        <p className="mt-1 text-xs leading-5 text-slate-500">这些字段由设置页维护，会随表单一起校验。</p>
      </div>
      {activeDefinitions.map((definition) => (
        <CustomFieldInput
          key={definition.key}
          definition={definition}
          value={values[definition.key]}
          onChange={(value) => {
            setValues((current) => ({ ...current, [definition.key]: value }));
          }}
        />
      ))}
    </div>
  );
}

function CustomFieldInput({
  definition,
  value,
  onChange,
}: {
  definition: CustomFieldDefinition;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const label = `${definition.label}${definition.required ? " *" : ""}`;

  if (definition.fieldType === "boolean") {
    return (
      <label className="flex min-h-12 items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800">
        <input
          type="checkbox"
          checked={value === true}
          onChange={(event) => onChange(event.target.checked)}
          className="h-5 w-5 rounded border-slate-300"
        />
        <span>{label}</span>
      </label>
    );
  }

  if (definition.fieldType === "select") {
    return (
      <Field label={label}>
        <select
          className={inputClass}
          value={typeof value === "string" ? value : ""}
          onChange={(event) => onChange(event.target.value)}
          required={definition.required}
        >
          <option value="">请选择</option>
          {choices(definition).map((choice) => (
            <option key={choice} value={choice}>
              {choice}
            </option>
          ))}
        </select>
      </Field>
    );
  }

  if (definition.fieldType === "multi_select") {
    const selected = Array.isArray(value) ? value.map(String) : [];
    return (
      <Field label={label} hint="按住多选，或在手机上逐项点选。">
        <select
          multiple
          className={`${textareaClass} min-h-36`}
          value={selected}
          onChange={(event) => {
            onChange(Array.from(event.target.selectedOptions).map((option) => option.value));
          }}
          required={definition.required}
        >
          {choices(definition).map((choice) => (
            <option key={choice} value={choice}>
              {choice}
            </option>
          ))}
        </select>
      </Field>
    );
  }

  const type =
    definition.fieldType === "date"
      ? "date"
      : definition.fieldType === "number" || definition.fieldType === "rating"
        ? "number"
        : "text";

  return (
    <Field label={label}>
      <input
        className={inputClass}
        type={type}
        min={definition.fieldType === "rating" ? 1 : undefined}
        max={definition.fieldType === "rating" ? 5 : undefined}
        value={stringValue(value)}
        required={definition.required}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}

function choices(definition: CustomFieldDefinition) {
  const rawChoices = definition.options?.choices;
  return Array.isArray(rawChoices) ? rawChoices.map(String) : [];
}

function stringValue(value: unknown) {
  return value === null || value === undefined ? "" : String(value);
}

function compactValues(values: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(values).filter(([, value]) => {
      if (value === null || value === undefined || value === "") return false;
      if (Array.isArray(value) && value.length === 0) return false;
      return true;
    }),
  );
}
