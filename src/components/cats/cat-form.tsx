import type { ReactNode } from "react";

import {
  Card,
  Field,
  SubmitButton,
  inputClass,
  textareaClass,
} from "@/components/settings/app-ui";
import { CustomFieldsEditor } from "@/components/settings/custom-fields-editor";
import { sexLabels, statusLabels } from "@/components/cats/labels";
import { getUploadUrl } from "@/app/api/upload/helpers";

type CatFormRecord = {
  id: string;
  name: string;
  photoPath: string | null;
  birthDate: string | null;
  sex: keyof typeof sexLabels | null;
  neutered: boolean | null;
  weightKg: string | null;
  currentStatus: keyof typeof statusLabels | null;
  medicalSummary: string | null;
  notes: string | null;
  customFields: Record<string, unknown>;
};

type CustomFieldDefinition = {
  key: string;
  label: string;
  fieldType: "text" | "number" | "date" | "boolean" | "select" | "multi_select" | "rating";
  options: Record<string, unknown> | null;
  required: boolean;
  active: boolean;
};

type Props = {
  action: (formData: FormData) => Promise<void>;
  cat?: CatFormRecord | null;
  customFields: CustomFieldDefinition[];
  submitLabel: string;
  footer?: ReactNode;
};

export function CatForm({ action, cat, customFields, submitLabel, footer }: Props) {
  return (
    <Card>
      <form action={action} className="grid gap-4">
        {cat ? <input type="hidden" name="catId" value={cat.id} /> : null}
        <Field label="猫咪名字 *">
          <input className={inputClass} name="name" defaultValue={cat?.name ?? ""} required />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="性别">
            <select className={inputClass} name="sex" defaultValue={cat?.sex ?? "unknown"}>
              {Object.entries(sexLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="生日">
            <input
              className={inputClass}
              type="date"
              name="birthDate"
              defaultValue={cat?.birthDate ?? ""}
            />
          </Field>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="体重 kg">
            <input
              className={inputClass}
              type="number"
              step="0.001"
              min="0"
              name="weightKg"
              defaultValue={cat?.weightKg ?? ""}
              inputMode="decimal"
            />
          </Field>
          <Field label="当前状态">
            <select
              className={inputClass}
              name="currentStatus"
              defaultValue={cat?.currentStatus ?? "normal"}
            >
              {Object.entries(statusLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <label className="flex min-h-12 items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800">
          <input
            type="checkbox"
            name="neutered"
            defaultChecked={cat?.neutered ?? false}
            className="h-5 w-5 rounded border-slate-300"
          />
          <span>已绝育</span>
        </label>
        <Field label="猫咪照片">
          <input type="hidden" name="photoPath" value={cat?.photoPath ?? ""} />
          <div className="grid gap-3 rounded-lg border border-slate-200 bg-white p-3">
            <PhotoPreview path={cat?.photoPath ?? null} fallback={cat?.name ?? "猫"} />
            <input
              className={inputClass}
              name="photoFile"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
            />
          </div>
        </Field>
        <Field label="病史摘要">
          <textarea
            className={textareaClass}
            name="medicalSummary"
            defaultValue={cat?.medicalSummary ?? ""}
            placeholder="慢性病、过敏、长期用药等"
          />
        </Field>
        <Field label="备注">
          <textarea
            className={textareaClass}
            name="notes"
            defaultValue={cat?.notes ?? ""}
            placeholder="性格、喂养习惯、日常观察"
          />
        </Field>
        <CustomFieldsEditor definitions={customFields} initialValues={cat?.customFields} />
        <SubmitButton>{submitLabel}</SubmitButton>
        {footer}
      </form>
    </Card>
  );
}

function PhotoPreview({ path, fallback }: { path: string | null; fallback: string }) {
  const src = getUploadUrl(path);

  if (!src) {
    return (
      <div className="flex h-28 w-28 items-center justify-center rounded-2xl bg-slate-100 text-3xl font-bold text-slate-500">
        {fallback.slice(0, 1) || "P"}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={`${fallback} 照片`}
      className="h-28 w-28 rounded-2xl object-cover"
    />
  );
}
