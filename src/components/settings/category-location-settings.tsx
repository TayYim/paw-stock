import { Archive, CheckCircle2, CircleOff, Pencil, Save } from "lucide-react";
import type { ReactNode } from "react";

import {
  Card,
  EmptyState,
  Field,
  Pill,
  SubmitButton,
  inputClass,
  textareaClass,
} from "@/components/settings/app-ui";
import {
  createCategoryAction,
  createLocationAction,
  updateCategoryAction,
  updateCategoryLifecycleAction,
  updateLocationAction,
  updateLocationLifecycleAction,
} from "@/server/actions/inventory";

type CategoryRecord = {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
  sortOrder: number;
  active: boolean;
};

type LocationRecord = {
  id: string;
  name: string;
  description: string | null;
  sortOrder: number;
  active: boolean;
};

export function CategorySettings({
  categories,
  canManage,
}: {
  categories: CategoryRecord[];
  canManage: boolean;
}) {
  return (
    <div className="grid gap-4">
      {canManage ? (
        <Card>
          <form action={createCategoryAction} className="grid gap-4">
            <Field label="分类名称 *">
              <input className={inputClass} name="name" required placeholder="主食罐、猫砂、药品" />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="图标">
                <input className={inputClass} name="icon" placeholder="🥫" />
              </Field>
              <Field label="颜色">
                <input className={inputClass} name="color" placeholder="#f59e0b" />
              </Field>
            </div>
            <SubmitButton>创建分类</SubmitButton>
          </form>
        </Card>
      ) : null}
      {categories.length === 0 ? (
        <EmptyState title="暂无分类" body="分类用于整理猫粮、猫砂、药品、清洁用品等物品。" />
      ) : (
        <div className="grid gap-3">
          {categories.map((category) => (
            <Card key={category.id}>
              <div className="grid gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="break-words font-bold text-slate-950">
                      {category.icon ? `${category.icon} ` : ""}
                      {category.name}
                    </h2>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <ColorPill color={category.color} />
                      <Pill>排序 {category.sortOrder}</Pill>
                    </div>
                  </div>
                  <Pill tone={category.active ? "green" : "slate"}>{category.active ? "启用" : "停用"}</Pill>
                </div>
                {canManage ? (
                  <div className="grid gap-3">
                    <CategoryEditDetails category={category} />
                    <CategoryLifecycleControls category={category} />
                  </div>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function LocationSettings({
  locations,
  canManage,
}: {
  locations: LocationRecord[];
  canManage: boolean;
}) {
  return (
    <div className="grid gap-4">
      {canManage ? (
        <Card>
          <form action={createLocationAction} className="grid gap-4">
            <Field label="位置名称 *">
              <input className={inputClass} name="name" required placeholder="玄关柜、厨房上层、猫房" />
            </Field>
            <Field label="位置说明">
              <textarea className={textareaClass} name="description" placeholder="可写楼层、柜子、储物盒编号" />
            </Field>
            <SubmitButton>创建位置</SubmitButton>
          </form>
        </Card>
      ) : null}
      {locations.length === 0 ? (
        <EmptyState title="暂无存放位置" body="位置用于入库和查找批次，建议按实际储物点命名。" />
      ) : (
        <div className="grid gap-3">
          {locations.map((location) => (
            <Card key={location.id}>
              <div className="grid gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="break-words font-bold text-slate-950">{location.name}</h2>
                    {location.description ? (
                      <p className="mt-2 break-words text-sm leading-6 text-slate-600">{location.description}</p>
                    ) : null}
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Pill>排序 {location.sortOrder}</Pill>
                    </div>
                  </div>
                  <Pill tone={location.active ? "green" : "slate"}>{location.active ? "启用" : "停用"}</Pill>
                </div>
                {canManage ? (
                  <div className="grid gap-3">
                    <LocationEditDetails location={location} />
                    <LocationLifecycleControls location={location} />
                  </div>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function CategoryEditDetails({ category }: { category: CategoryRecord }) {
  return (
    <details className="rounded-lg bg-slate-50 p-3">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-slate-800">
        <span className="inline-flex items-center gap-2">
          <Pencil className="h-4 w-4" aria-hidden="true" />
          编辑
        </span>
        <span className="text-xs font-medium text-slate-500">展开</span>
      </summary>
      <form action={updateCategoryAction} className="mt-4 grid gap-4">
        <input type="hidden" name="categoryId" value={category.id} />
        <Field label="分类名称 *">
          <input className={inputClass} name="name" defaultValue={category.name} required />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="图标">
            <input className={inputClass} name="icon" defaultValue={category.icon ?? ""} />
          </Field>
          <Field label="颜色">
            <input className={inputClass} name="color" defaultValue={category.color ?? ""} placeholder="#f59e0b" />
          </Field>
        </div>
        <Field label="排序">
          <input className={inputClass} type="number" name="sortOrder" defaultValue={category.sortOrder} />
        </Field>
        <SubmitButton>
          <span className="inline-flex items-center gap-2">
            <Save className="h-4 w-4" aria-hidden="true" />
            保存分类
          </span>
        </SubmitButton>
      </form>
    </details>
  );
}

function LocationEditDetails({ location }: { location: LocationRecord }) {
  return (
    <details className="rounded-lg bg-slate-50 p-3">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-slate-800">
        <span className="inline-flex items-center gap-2">
          <Pencil className="h-4 w-4" aria-hidden="true" />
          编辑
        </span>
        <span className="text-xs font-medium text-slate-500">展开</span>
      </summary>
      <form action={updateLocationAction} className="mt-4 grid gap-4">
        <input type="hidden" name="locationId" value={location.id} />
        <Field label="位置名称 *">
          <input className={inputClass} name="name" defaultValue={location.name} required />
        </Field>
        <Field label="位置说明">
          <textarea className={textareaClass} name="description" defaultValue={location.description ?? ""} />
        </Field>
        <Field label="排序">
          <input className={inputClass} type="number" name="sortOrder" defaultValue={location.sortOrder} />
        </Field>
        <SubmitButton>
          <span className="inline-flex items-center gap-2">
            <Save className="h-4 w-4" aria-hidden="true" />
            保存位置
          </span>
        </SubmitButton>
      </form>
    </details>
  );
}

function CategoryLifecycleControls({ category }: { category: CategoryRecord }) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      <LifecycleForm
        action={updateCategoryLifecycleAction}
        idName="categoryId"
        idValue={category.id}
        intent={category.active ? "deactivate" : "activate"}
        tone={category.active ? "secondary" : "primary"}
        icon={category.active ? <CircleOff className="h-4 w-4" aria-hidden="true" /> : <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
      >
        {category.active ? "停用分类" : "启用分类"}
      </LifecycleForm>
      {category.active ? (
        <LifecycleForm
          action={updateCategoryLifecycleAction}
          idName="categoryId"
          idValue={category.id}
          intent="archive"
          tone="danger"
          icon={<Archive className="h-4 w-4" aria-hidden="true" />}
        >
          归档分类
        </LifecycleForm>
      ) : null}
    </div>
  );
}

function LocationLifecycleControls({ location }: { location: LocationRecord }) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      <LifecycleForm
        action={updateLocationLifecycleAction}
        idName="locationId"
        idValue={location.id}
        intent={location.active ? "deactivate" : "activate"}
        tone={location.active ? "secondary" : "primary"}
        icon={location.active ? <CircleOff className="h-4 w-4" aria-hidden="true" /> : <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
      >
        {location.active ? "停用位置" : "启用位置"}
      </LifecycleForm>
      {location.active ? (
        <LifecycleForm
          action={updateLocationLifecycleAction}
          idName="locationId"
          idValue={location.id}
          intent="archive"
          tone="danger"
          icon={<Archive className="h-4 w-4" aria-hidden="true" />}
        >
          归档位置
        </LifecycleForm>
      ) : null}
    </div>
  );
}

function LifecycleForm({
  action,
  idName,
  idValue,
  intent,
  tone,
  icon,
  children,
}: {
  action: (formData: FormData) => Promise<void>;
  idName: "categoryId" | "locationId";
  idValue: string;
  intent: "activate" | "deactivate" | "archive";
  tone: "primary" | "secondary" | "danger";
  icon: ReactNode;
  children: ReactNode;
}) {
  const toneClass =
    tone === "danger"
      ? "border border-rose-200 bg-rose-50 text-rose-700"
      : tone === "secondary"
        ? "border border-slate-200 bg-white text-slate-800"
        : "bg-slate-950 text-white";

  return (
    <form action={action}>
      <input type="hidden" name={idName} value={idValue} />
      <input type="hidden" name="intent" value={intent} />
      <button
        type="submit"
        className={`inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold shadow-sm ${toneClass}`}
      >
        {icon}
        {children}
      </button>
    </form>
  );
}

function ColorPill({ color }: { color: string | null }) {
  if (!color) return <Pill>未设置颜色</Pill>;

  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
      <span
        className="h-2.5 w-2.5 rounded-full border border-white shadow-sm"
        style={{ backgroundColor: color }}
        aria-hidden="true"
      />
      {color}
    </span>
  );
}
