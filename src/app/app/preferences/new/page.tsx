import { PreferenceForm } from "@/components/cats/preference-form";
import {
  AppPageShell,
  FlashMessage,
  ReadOnlyNotice,
  SecondaryLink,
} from "@/components/settings/app-ui";
import { getPreferenceFormPageData } from "@/server/queries/cats";

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function NewPreferencePage({ searchParams }: PageProps) {
  const [data, params] = await Promise.all([getPreferenceFormPageData(), searchParams]);
  const defaultCatId = first(params?.catId);
  const defaultItemId = first(params?.itemId);

  return (
    <AppPageShell
      title="记录偏好"
      eyebrow="猫咪 × 物品"
      description="保存猫咪对食物、用品或药品的接受度和异常反应。"
      actions={<SecondaryLink href="/app/cats">猫咪</SecondaryLink>}
    >
      <FlashMessage success={params?.success} error={params?.error} />
      {data.canManagePreferences ? (
        <PreferenceForm
          cats={data.cats}
          items={data.items}
          defaultCatId={defaultCatId}
          defaultItemId={defaultItemId}
        />
      ) : (
        <ReadOnlyNotice />
      )}
    </AppPageShell>
  );
}

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}
