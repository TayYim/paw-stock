"use client";

import { useMemo, useRef, useState } from "react";

import { Field, inputClass, textareaClass } from "@/components/settings/app-ui";

type CustomFieldDefinition = {
  key: string;
  label: string;
  fieldType: "text" | "number" | "date" | "boolean" | "select" | "multi_select" | "rating";
  options: { choices?: string[]; min?: number; max?: number; step?: number } | null;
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
  const initialCustomValues = initialValues ?? {};
  const hiddenInputRef = useRef<HTMLInputElement | null>(null);
  const valuesRef = useRef<Record<string, unknown>>(initialCustomValues);
  const [values, setValues] = useState<Record<string, unknown>>(initialCustomValues);
  const serialized = JSON.stringify(compactValues(values));

  function updateValue(key: string, value: unknown) {
    const nextValues = { ...valuesRef.current, [key]: value };
    valuesRef.current = nextValues;

    if (hiddenInputRef.current) {
      hiddenInputRef.current.value = JSON.stringify(compactValues(nextValues));
    }

    setValues(nextValues);
  }

  if (activeDefinitions.length === 0) {
    return <input type="hidden" name="customFields" value="{}" />;
  }

  return (
    <div className="grid gap-4">
      <input ref={hiddenInputRef} type="hidden" name="customFields" defaultValue={serialized} />
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
        <h2 className="text-sm font-semibold text-slate-950">自定义字段</h2>
        <p className="mt-1 text-xs leading-5 text-slate-500">这些字段由设置页维护，会随表单一起校验。</p>
      </div>
      {activeDefinitions.map((definition) => (
        <CustomFieldInput
          key={definition.key}
          definition={definition}
          value={values[definition.key]}
          onChange={(value) => updateValue(definition.key, value)}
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
        <input type="hidden" name={customFieldInputName(definition.key)} value="false" />
        <input
          type="checkbox"
          name={customFieldInputName(definition.key)}
          value="true"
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
          name={customFieldInputName(definition.key)}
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
          name={customFieldInputName(definition.key)}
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
  const rating = ratingInputOptions(definition);

  return (
    <Field label={label}>
      <input
        className={inputClass}
        name={customFieldInputName(definition.key)}
        type={type}
        min={definition.fieldType === "rating" ? rating.min : undefined}
        max={definition.fieldType === "rating" ? rating.max : undefined}
        step={definition.fieldType === "number" ? "any" : definition.fieldType === "rating" ? rating.step : undefined}
        value={stringValue(value)}
        required={definition.required}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}

function customFieldInputName(key: string) {
  return `customField:${key}`;
}

function choices(definition: CustomFieldDefinition) {
  const rawChoices = definition.options?.choices;
  return Array.isArray(rawChoices) ? rawChoices.map(String) : [];
}

function ratingInputOptions(definition: CustomFieldDefinition) {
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
