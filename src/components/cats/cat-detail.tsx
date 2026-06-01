import Link from "next/link";

import { deleteCatAction, deleteHealthEventAction } from "@/server/actions/cats";
import { groupCatPreferenceSections } from "@/server/queries/cats";
import {
  Card,
  EmptyState,
  Pill,
  SecondaryLink,
  SubmitButton,
  formatDate,
  formatDateTime,
} from "@/components/settings/app-ui";
import {
  healthEventLabels,
  preferenceLabels,
  severityLabels,
  severityTones,
  sexLabels,
  statusLabels,
  statusTones,
} from "@/components/cats/labels";
import { getUploadUrl } from "@/app/api/upload/helpers";
import { formatQuantity } from "@/components/inventory/status-badges";

type CatDetailRecord = {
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
  deletedAt: Date | null;
};

type PreferenceRecord = {
  id: string;
  itemId: string;
  itemName: string;
  brand: string | null;
  rating: number | null;
  preferenceLabel: keyof typeof preferenceLabels | null;
  reactionTags: string[];
  suspectedProblem: boolean;
  notes: string | null;
  lastObservedAt: string | null;
};

type HealthRecord = {
  id: string;
  eventType: keyof typeof healthEventLabels;
  severity: keyof typeof severityLabels | null;
  occurredAt: Date;
  relatedItemName: string | null;
  title: string;
  description: string;
  treatment: string | null;
  vetVisited: boolean;
  customFields: Record<string, unknown>;
};

type MovementRecord = {
  id: string;
  itemId: string;
  itemName: string;
  quantity: string;
  unit: string;
  occurredAt: Date;
  note: string | null;
};

type CustomFieldDefinition = {
  key: string;
  label: string;
};

type Props = {
  cat: CatDetailRecord;
  preferences: PreferenceRecord[];
  healthEvents: HealthRecord[];
  movements: MovementRecord[];
  customFields: CustomFieldDefinition[];
  canUpdate: boolean;
  canDelete: boolean;
  canManagePreferences: boolean;
  canManageHealth: boolean;
  canCreateHealth: boolean;
};

export function CatDetail({
  cat,
  preferences,
  healthEvents,
  movements,
  customFields,
  canUpdate,
  canDelete,
  canManagePreferences,
  canManageHealth,
  canCreateHealth,
}: Props) {
  const isDeleted = cat.deletedAt !== null;

  return (
    <div className="grid gap-4">
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <PhotoThumb path={cat.photoPath} name={cat.name} />
            <div className="min-w-0">
              <h2 className="text-xl font-bold text-slate-950">{cat.name}</h2>
              <p className="mt-1 text-sm text-slate-500">
                {sexLabels[cat.sex ?? "unknown"]} · {cat.neutered ? "已绝育" : "未标记绝育"}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            {isDeleted ? <Pill tone="slate">已软删除</Pill> : null}
            <Pill tone={statusTones[cat.currentStatus ?? "normal"]}>
              {statusLabels[cat.currentStatus ?? "normal"]}
            </Pill>
          </div>
        </div>
        {isDeleted ? (
          <p className="mt-4 rounded-lg bg-slate-50 p-3 text-sm font-medium leading-6 text-slate-600">
            该档案已软删除，历史偏好、健康事件和消耗记录仅供查看。
          </p>
        ) : null}
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <Info label="生日" value={formatDate(cat.birthDate)} />
          <Info label="体重" value={cat.weightKg ? `${cat.weightKg} kg` : "未填写"} />
        </dl>
        {cat.medicalSummary ? (
          <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm leading-6 text-amber-900">
            病史摘要：{cat.medicalSummary}
          </p>
        ) : null}
        {cat.notes ? <p className="mt-3 text-sm leading-6 text-slate-600">备注：{cat.notes}</p> : null}
        <CustomFieldSummary definitions={customFields} values={cat.customFields} />
        <div className="mt-4 flex flex-wrap gap-2">
          {canUpdate ? <SecondaryLink href={`/app/cats/${cat.id}/edit`}>编辑档案</SecondaryLink> : null}
          {canCreateHealth ? <SecondaryLink href={`/app/health/new?catId=${cat.id}`}>记录健康</SecondaryLink> : null}
          {canManagePreferences ? (
            <SecondaryLink href={`/app/preferences/new?catId=${cat.id}`}>记录偏好</SecondaryLink>
          ) : null}
        </div>
        {canCreateHealth ? <HealthPresetLinks catId={cat.id} /> : null}
        {canDelete ? (
          <form action={deleteCatAction} className="mt-4">
            <input type="hidden" name="catId" value={cat.id} />
            <SubmitButton tone="danger">软删除猫咪档案</SubmitButton>
          </form>
        ) : null}
      </Card>

      <PreferenceSections preferences={preferences} canManagePreferences={canManagePreferences} />

      <section className="grid gap-3">
        <SectionHeader title="近期消耗" />
        {movements.length === 0 ? (
          <EmptyState title="暂无消耗记录" body="给这只猫记录消耗后，会在这里显示最近使用过的物品。" />
        ) : (
          movements.map((movement) => (
            <Link key={movement.id} href={`/app/items/${movement.itemId}`} className="block">
              <Card className="transition hover:border-slate-300">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-semibold text-slate-950">{movement.itemName}</h3>
                    <p className="mt-1 text-sm text-slate-500">{formatDateTime(movement.occurredAt)}</p>
                  </div>
                  <Pill tone="orange">{formatQuantity(movement.quantity, movement.unit)}</Pill>
                </div>
                {movement.note ? <p className="mt-3 text-sm leading-6 text-slate-600">{movement.note}</p> : null}
              </Card>
            </Link>
          ))
        )}
      </section>

      <section className="grid gap-3">
        <SectionHeader title="健康事件" action={canCreateHealth ? `/app/health/new?catId=${cat.id}` : undefined} />
        {healthEvents.length === 0 ? (
          <EmptyState title="暂无健康记录" body="呕吐、用药、就医、食欲变化都可以在这里按时间留档。" />
        ) : (
          healthEvents.map((event) => (
            <Card key={event.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-semibold text-slate-950">{event.title}</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    {healthEventLabels[event.eventType]} · {formatDateTime(event.occurredAt)}
                  </p>
                </div>
                {event.severity ? (
                  <Pill tone={severityTones[event.severity]}>{severityLabels[event.severity]}</Pill>
                ) : null}
              </div>
              <p className="mt-3 text-sm leading-6 text-slate-600">{event.description}</p>
              {event.treatment ? (
                <p className="mt-2 text-sm leading-6 text-slate-600">处理：{event.treatment}</p>
              ) : null}
              <div className="mt-3 flex flex-wrap gap-2">
                {event.vetVisited ? <Pill tone="red">已就医</Pill> : null}
                {event.relatedItemName ? <Pill tone="amber">关联物品：{event.relatedItemName}</Pill> : null}
              </div>
              <CustomFieldSummary definitions={[]} values={event.customFields} />
              {canManageHealth ? (
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Link
                    href={`/app/health/${event.id}/edit`}
                    className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-200 text-sm font-semibold text-slate-800"
                  >
                    编辑
                  </Link>
                  <form action={deleteHealthEventAction}>
                    <input type="hidden" name="healthEventId" value={event.id} />
                    <SubmitButton tone="danger">删除</SubmitButton>
                  </form>
                </div>
              ) : null}
            </Card>
          ))
        )}
      </section>
    </div>
  );
}

function CustomFieldSummary({
  definitions,
  values,
}: {
  definitions: CustomFieldDefinition[];
  values: Record<string, unknown>;
}) {
  const entries = getCustomFieldEntries(definitions, values);
  if (entries.length === 0) return null;

  return (
    <div className="mt-4 rounded-lg bg-slate-50 p-3">
      <h3 className="text-xs font-semibold text-slate-500">自定义字段</h3>
      <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {entries.map((entry) => (
          <div key={entry.key}>
            <dt className="text-xs font-semibold text-slate-500">{entry.label}</dt>
            <dd className="mt-1 break-words text-sm font-semibold text-slate-950">{entry.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function HealthPresetLinks({ catId }: { catId: string }) {
  const presets = [
    { eventType: "vomit", label: "呕吐", title: "呕吐记录" },
    { eventType: "soft_stool", label: "软便", title: "软便记录" },
    { eventType: "medicine", label: "用药", title: "用药记录" },
  ];

  return (
    <div className="mt-4 grid gap-2">
      <p className="text-xs font-semibold text-slate-500">快速记录</p>
      <div className="grid grid-cols-3 gap-2">
        {presets.map((preset) => (
          <Link
            key={preset.eventType}
            href={presetHealthHref(catId, preset.eventType, preset.title)}
            className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-2 text-sm font-semibold text-slate-800"
          >
            {preset.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

function PreferenceSections({
  preferences,
  canManagePreferences,
}: {
  preferences: PreferenceRecord[];
  canManagePreferences: boolean;
}) {
  const groups = groupCatPreferenceSections(preferences);
  const sections = [
    { key: "problem", title: "疑似不适", records: groups.problem },
    { key: "liked", title: "喜欢", records: groups.liked },
    { key: "disliked", title: "不喜欢 / 拒吃", records: groups.disliked },
    { key: "other", title: "其他偏好", records: groups.other },
  ].filter((section) => section.records.length > 0);

  return (
    <section className="grid gap-3">
      <SectionHeader title="偏好记录" action={canManagePreferences ? "/app/preferences/new" : undefined} />
      {preferences.length === 0 ? (
        <EmptyState title="暂无偏好" body="记录每只猫对食物、用品和药品的反应，库存清零后也会保留。" />
      ) : (
        sections.map((section) => (
          <div key={section.key} className="grid gap-2">
            <h3 className="text-sm font-bold text-slate-700">{section.title}</h3>
            {section.records.map((preference) => (
              <PreferenceCard key={preference.id} preference={preference} />
            ))}
          </div>
        ))
      )}
    </section>
  );
}

function PreferenceCard({ preference }: { preference: PreferenceRecord }) {
  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-950">{preference.itemName}</h3>
          <p className="mt-1 text-sm text-slate-500">{preference.brand ?? "未填品牌"}</p>
        </div>
        <Pill tone={preferenceTone(preference)}>
          {preferenceLabels[preference.preferenceLabel ?? "unknown"]}
        </Pill>
      </div>
      <p className="mt-3 text-sm text-slate-600">
        评分：{preference.rating ? `${preference.rating}/5` : "未评分"} · 最近观察：
        {formatDate(preference.lastObservedAt)}
      </p>
      {preference.reactionTags.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {preference.reactionTags.map((tag) => (
            <Pill key={tag}>{tag}</Pill>
          ))}
        </div>
      ) : null}
      {preference.suspectedProblem ? (
        <p className="mt-3 rounded-lg bg-rose-50 p-3 text-sm font-medium text-rose-800">已标记疑似不适。</p>
      ) : null}
      {preference.notes ? (
        <p className="mt-3 text-sm leading-6 text-slate-600">{preference.notes}</p>
      ) : null}
    </Card>
  );
}

function PhotoThumb({ path, name }: { path: string | null; name: string }) {
  const src = getUploadUrl(path);
  if (!src) {
    return (
      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-xl font-bold text-slate-500">
        {name.slice(0, 1) || "P"}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={`${name} 照片`} className="h-16 w-16 shrink-0 rounded-2xl object-cover" />
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-slate-50 p-3">
      <dt className="text-xs font-semibold text-slate-500">{label}</dt>
      <dd className="mt-1 font-semibold text-slate-950">{value}</dd>
    </div>
  );
}

function SectionHeader({ title, action }: { title: string; action?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-lg font-bold text-slate-950">{title}</h2>
      {action ? (
        <Link href={action} className="text-sm font-semibold text-slate-700">
          新增
        </Link>
      ) : null}
    </div>
  );
}

function getCustomFieldEntries(
  definitions: CustomFieldDefinition[],
  values: Record<string, unknown>,
) {
  const knownKeys = new Set(definitions.map((definition) => definition.key));
  const definedEntries = definitions.flatMap((definition) => {
    const value = values[definition.key];
    if (!isDisplayableCustomValue(value)) return [];
    return [
      {
        key: definition.key,
        label: definition.label,
        value: formatCustomFieldValue(value),
      },
    ];
  });
  const historicalEntries = Object.entries(values)
    .filter(([key, value]) => !knownKeys.has(key) && isDisplayableCustomValue(value))
    .map(([key, value]) => ({
      key,
      label: key,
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
  if (Array.isArray(value)) return value.map(formatCustomFieldValue).join("、");
  if (value && typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function preferenceTone(preference: PreferenceRecord) {
  if (preference.suspectedProblem) return "red";
  if (preference.preferenceLabel === "love" || preference.preferenceLabel === "like") return "green";
  if (preference.preferenceLabel === "dislike" || preference.preferenceLabel === "refuse") return "amber";
  return "blue";
}

function presetHealthHref(catId: string, eventType: string, title: string) {
  const params = new URLSearchParams({ catId, eventType, title });
  return `/app/health/new?${params.toString()}`;
}
