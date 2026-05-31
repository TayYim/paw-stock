import { createHealthEventAction, updateHealthEventAction } from "@/server/actions/cats";
import {
  Card,
  Field,
  Pill,
  SubmitButton,
  formatDateTime,
  inputClass,
  textareaClass,
} from "@/components/settings/app-ui";
import { CustomFieldsEditor } from "@/components/settings/custom-fields-editor";
import { healthEventLabels, severityLabels } from "@/components/cats/labels";

type CatOption = {
  id: string;
  name: string;
};

type ItemOption = {
  id: string;
  name: string;
  brand: string | null;
};

type MovementOption = {
  id: string;
  itemName: string;
  type: string;
  quantity: string;
  unit: string;
  occurredAt: Date;
};

type CustomFieldDefinition = {
  key: string;
  label: string;
  fieldType: "text" | "number" | "date" | "boolean" | "select" | "multi_select" | "rating";
  options: Record<string, unknown> | null;
  required: boolean;
  active: boolean;
};

type HealthEditRecord = {
  id: string;
  catId: string;
  catName: string;
  eventType: keyof typeof healthEventLabels;
  severity: keyof typeof severityLabels | null;
  occurredAt: Date;
  relatedItemId: string | null;
  relatedStockMovementId: string | null;
  relatedItemName: string | null;
  title: string;
  description: string;
  treatment: string | null;
  vetVisited: boolean;
  customFields: Record<string, unknown>;
};

export function HealthEventCreateForm({
  cats,
  items,
  movements,
  customFields,
  defaultCatId,
  defaultEventType,
  defaultTitle,
}: {
  cats: CatOption[];
  items: ItemOption[];
  movements: MovementOption[];
  customFields: CustomFieldDefinition[];
  defaultCatId?: string;
  defaultEventType?: keyof typeof healthEventLabels;
  defaultTitle?: string;
}) {
  return (
    <Card>
      <form action={createHealthEventAction} className="grid gap-4">
        <Field label="猫咪 *">
          <select className={inputClass} name="catId" defaultValue={defaultCatId ?? cats[0]?.id} required>
            {cats.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="事件类型 *">
            <select className={inputClass} name="eventType" defaultValue={defaultEventType ?? "other"} required>
              {Object.entries(healthEventLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="严重程度">
            <select className={inputClass} name="severity" defaultValue="">
              <option value="">不标记</option>
              {Object.entries(severityLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="发生时间 *">
          <input className={inputClass} type="datetime-local" name="occurredAt" required />
        </Field>
        <Field label="标题 *">
          <input
            className={inputClass}
            name="title"
            defaultValue={defaultTitle ?? ""}
            required
            placeholder="例如：晚饭后呕吐一次"
          />
        </Field>
        <Field label="描述 *">
          <textarea
            className={textareaClass}
            name="description"
            required
            placeholder="发生前后吃了什么、状态如何、持续多久"
          />
        </Field>
        <Field label="处理方式">
          <textarea className={textareaClass} name="treatment" placeholder="观察、禁食、用药或就医建议" />
        </Field>
        <label className="flex min-h-12 items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800">
          <input type="checkbox" name="vetVisited" className="h-5 w-5 rounded border-slate-300" />
          <span>已就医</span>
        </label>
        <Field label="关联物品">
          <select className={inputClass} name="relatedItemId" defaultValue="">
            <option value="">不关联</option>
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
                {item.brand ? ` · ${item.brand}` : ""}
              </option>
            ))}
          </select>
        </Field>
        <Field label="关联消耗记录">
          <select className={inputClass} name="relatedStockMovementId" defaultValue="">
            <option value="">不关联</option>
            {movements.map((movement) => (
              <option key={movement.id} value={movement.id}>
                {formatDateTime(movement.occurredAt)} · {movement.itemName} · {movement.quantity}
                {movement.unit}
              </option>
            ))}
          </select>
        </Field>
        <CustomFieldsEditor definitions={customFields} />
        <SubmitButton>保存健康事件</SubmitButton>
      </form>
    </Card>
  );
}

export function HealthEventEditForm({
  event,
  items,
  movements,
  customFields,
}: {
  event: HealthEditRecord;
  items: ItemOption[];
  movements: MovementOption[];
  customFields: CustomFieldDefinition[];
}) {
  return (
    <Card>
      <div className="mb-4 grid gap-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
        <div className="flex flex-wrap gap-2">
          <Pill>{event.catName}</Pill>
          <Pill tone="blue">{healthEventLabels[event.eventType]}</Pill>
          {event.relatedItemName ? <Pill tone="amber">关联：{event.relatedItemName}</Pill> : null}
        </div>
        <p>发生时间：{formatDateTime(event.occurredAt)}</p>
      </div>
      <form action={updateHealthEventAction} className="grid gap-4">
        <input type="hidden" name="healthEventId" value={event.id} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="事件类型 *">
            <select className={inputClass} name="eventType" defaultValue={event.eventType} required>
              {Object.entries(healthEventLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="严重程度">
            <select className={inputClass} name="severity" defaultValue={event.severity ?? ""}>
              <option value="">不标记</option>
              {Object.entries(severityLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="发生时间 *">
          <input
            className={inputClass}
            type="datetime-local"
            name="occurredAt"
            defaultValue={datetimeLocalInputValue(event.occurredAt)}
            required
          />
        </Field>
        <Field label="标题 *">
          <input className={inputClass} name="title" defaultValue={event.title} required />
        </Field>
        <Field label="描述 *">
          <textarea className={textareaClass} name="description" defaultValue={event.description} required />
        </Field>
        <Field label="处理方式">
          <textarea className={textareaClass} name="treatment" defaultValue={event.treatment ?? ""} />
        </Field>
        <label className="flex min-h-12 items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800">
          <input
            type="checkbox"
            name="vetVisited"
            defaultChecked={event.vetVisited}
            className="h-5 w-5 rounded border-slate-300"
          />
          <span>已就医</span>
        </label>
        <Field label="关联物品">
          <select className={inputClass} name="relatedItemId" defaultValue={event.relatedItemId ?? ""}>
            <option value="">不关联</option>
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
                {item.brand ? ` · ${item.brand}` : ""}
              </option>
            ))}
          </select>
        </Field>
        <Field label="关联消耗记录">
          <select
            className={inputClass}
            name="relatedStockMovementId"
            defaultValue={event.relatedStockMovementId ?? ""}
          >
            <option value="">不关联</option>
            {movements.map((movement) => (
              <option key={movement.id} value={movement.id}>
                {formatDateTime(movement.occurredAt)} · {movement.itemName} · {movement.quantity}
                {movement.unit}
              </option>
            ))}
          </select>
        </Field>
        <CustomFieldsEditor definitions={customFields} initialValues={event.customFields} />
        <SubmitButton>更新健康事件</SubmitButton>
      </form>
    </Card>
  );
}

function datetimeLocalInputValue(value: Date | string) {
  const date = typeof value === "string" ? new Date(value) : value;
  const pad = (entry: number) => entry.toString().padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}
