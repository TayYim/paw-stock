import { upsertPreferenceAction } from "@/server/actions/cats";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import {
  Card,
  EmptyState,
  Field,
  SubmitButton,
  inputClass,
  textareaClass,
} from "@/components/settings/app-ui";
import { preferenceLabels } from "@/components/cats/labels";

type CatOption = {
  id: string;
  name: string;
};

type ItemOption = {
  id: string;
  name: string;
  brand: string | null;
  defaultUnit: string;
};

type Props = {
  cats: CatOption[];
  items: ItemOption[];
  defaultCatId?: string;
  defaultItemId?: string;
};

export function PreferenceForm({ cats, items, defaultCatId, defaultItemId }: Props) {
  if (cats.length === 0 || items.length === 0) {
    return (
      <EmptyState
        title="缺少可记录对象"
        body="偏好需要至少一只猫咪和一个物品。请先添加猫咪档案和物品主数据。"
      />
    );
  }

  return (
    <BottomSheet title="偏好评分/标签弹层" trigger="记录偏好" defaultOpen>
      <Card>
      <form action={upsertPreferenceAction} className="grid gap-4">
        <Field label="猫咪 *">
          <select className={inputClass} name="catId" defaultValue={defaultCatId ?? cats[0]?.id} required>
            {cats.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="物品 *">
          <select className={inputClass} name="itemId" defaultValue={defaultItemId ?? items[0]?.id} required>
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
                {item.brand ? ` · ${item.brand}` : ""}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="偏好标签">
            <select className={inputClass} name="preferenceLabel" defaultValue="unknown">
              {Object.entries(preferenceLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="评分 1-5">
            <input className={inputClass} type="number" min="1" max="5" name="rating" inputMode="numeric" />
          </Field>
        </div>
        <Field label="最近观察日期">
          <input className={inputClass} type="date" name="lastObservedAt" />
        </Field>
        <Field label="反应标签" hint="多个标签用英文逗号分隔，例如：软便,挑食,爱吃。">
          <input className={inputClass} name="reactionTags" placeholder="爱吃,不耐受" />
        </Field>
        <label className="flex min-h-12 items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800">
          <input type="checkbox" name="suspectedProblem" className="h-5 w-5 rounded border-slate-300" />
          <span>怀疑引发不适</span>
        </label>
        <Field label="备注">
          <textarea
            className={textareaClass}
            name="notes"
            placeholder="记录吃完后的精神、便便、呕吐、拒吃等情况"
          />
        </Field>
        <SubmitButton>保存偏好</SubmitButton>
      </form>
      </Card>
    </BottomSheet>
  );
}
