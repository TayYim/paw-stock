import {
  Card,
  EmptyState,
  Field,
  Pill,
  SubmitButton,
  inputClass,
  textareaClass,
} from "@/components/settings/app-ui";
import { upsertCustomFieldAction } from "@/server/actions/settings";

const entityLabels = {
  cat: "猫咪",
  item: "物品",
  stock_lot: "批次",
  health_event: "健康事件",
} as const;

const fieldTypeLabels = {
  text: "文本",
  number: "数字",
  date: "日期",
  boolean: "开关",
  select: "单选",
  multi_select: "多选",
  rating: "评分",
} as const;

type CustomFieldRecord = {
  id: string;
  entityType: keyof typeof entityLabels;
  key: string;
  label: string;
  fieldType: keyof typeof fieldTypeLabels;
  options: Record<string, unknown> | null;
  required: boolean;
  sortOrder: number;
  active: boolean;
};

export function CustomFieldsSettings({
  customFields,
  canManage,
}: {
  customFields: CustomFieldRecord[];
  canManage: boolean;
}) {
  return (
    <div className="grid gap-4">
      {canManage ? <CustomFieldForm /> : null}
      {customFields.length === 0 ? (
        <EmptyState title="暂无自定义字段" body="可为猫咪、物品、批次和健康事件添加额外记录维度。" />
      ) : (
        <div className="grid gap-3">
          {customFields.map((field) => (
            <Card key={field.id}>
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-bold text-slate-950">{field.label}</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {entityLabels[field.entityType]} · {field.key}
                  </p>
                </div>
                <Pill tone={field.active ? "green" : "slate"}>{field.active ? "启用" : "停用"}</Pill>
              </div>
              {canManage ? <CustomFieldForm field={field} compact /> : <ReadOnlyField field={field} />}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function CustomFieldForm({ field, compact = false }: { field?: CustomFieldRecord; compact?: boolean }) {
  const form = (
      <form action={upsertCustomFieldAction} className="grid gap-4">
        {field ? <input type="hidden" name="id" value={field.id} /> : null}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="适用对象">
            <select className={inputClass} name="entityType" defaultValue={field?.entityType ?? "cat"}>
              {Object.entries(entityLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="字段类型">
            <select className={inputClass} name="fieldType" defaultValue={field?.fieldType ?? "text"}>
              {Object.entries(fieldTypeLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="字段 key *">
            <input className={inputClass} name="key" defaultValue={field?.key ?? ""} required />
          </Field>
          <Field label="字段名称 *">
            <input className={inputClass} name="label" defaultValue={field?.label ?? ""} required />
          </Field>
        </div>
        <Field label="选项" hint="单选或多选字段每行一个选项。">
          <textarea className={textareaClass} name="options" defaultValue={optionsText(field?.options)} />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="评分最小值">
            <input
              className={inputClass}
              type="number"
              name="ratingMin"
              step="any"
              defaultValue={ratingOption(field?.options, "min", 1)}
            />
          </Field>
          <Field label="评分最大值">
            <input
              className={inputClass}
              type="number"
              name="ratingMax"
              step="any"
              defaultValue={ratingOption(field?.options, "max", 5)}
            />
          </Field>
          <Field label="评分步长">
            <input
              className={inputClass}
              type="number"
              name="ratingStep"
              min="0.01"
              step="any"
              defaultValue={ratingOption(field?.options, "step", 1)}
            />
          </Field>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="排序">
            <input
              className={inputClass}
              type="number"
              name="sortOrder"
              defaultValue={field?.sortOrder ?? 0}
              inputMode="numeric"
            />
          </Field>
          <label className="flex min-h-12 items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 sm:mt-7">
            <input type="hidden" name="required" value="off" />
            <input
              type="checkbox"
              name="required"
              defaultChecked={field?.required ?? false}
              className="h-5 w-5 rounded border-slate-300"
            />
            <span>必填</span>
          </label>
          <label className="flex min-h-12 items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 sm:mt-7">
            <input type="hidden" name="active" value="off" />
            <input
              type="checkbox"
              name="active"
              defaultChecked={field?.active ?? true}
              className="h-5 w-5 rounded border-slate-300"
            />
            <span>启用</span>
          </label>
        </div>
        <SubmitButton>{field ? "保存字段" : "创建字段"}</SubmitButton>
      </form>
  );

  if (compact) {
    return <div className="rounded-lg bg-slate-50 p-3">{form}</div>;
  }

  return <Card>{form}</Card>;
}

function ReadOnlyField({ field }: { field: CustomFieldRecord }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Pill>{fieldTypeLabels[field.fieldType]}</Pill>
      {field.required ? <Pill tone="amber">必填</Pill> : null}
      <Pill>排序 {field.sortOrder}</Pill>
    </div>
  );
}

function optionsText(options: Record<string, unknown> | null | undefined) {
  const choices = options?.choices;
  return Array.isArray(choices) ? choices.join("\n") : "";
}

function ratingOption(
  options: Record<string, unknown> | null | undefined,
  key: "min" | "max" | "step",
  fallback: number,
) {
  const value = options?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}
