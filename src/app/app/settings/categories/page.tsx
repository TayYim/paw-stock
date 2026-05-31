import { CategorySettings } from "@/components/settings/category-location-settings";
import {
  AppPageShell,
  FlashMessage,
  ReadOnlyNotice,
  SecondaryLink,
} from "@/components/settings/app-ui";
import { getCategoriesSettingsData } from "@/server/queries/settings";

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function CategoriesSettingsPage({ searchParams }: PageProps) {
  const [data, params] = await Promise.all([getCategoriesSettingsData(), searchParams]);

  return (
    <AppPageShell
      title="用品分类"
      eyebrow="设置"
      description="分类用于物品主数据和库存筛选，页面以卡片展示，不直接暴露数据库表。"
      actions={<SecondaryLink href="/app/settings">返回</SecondaryLink>}
    >
      <FlashMessage success={params?.success} error={params?.error} />
      {!data.canManageCategories ? <ReadOnlyNotice /> : null}
      <CategorySettings categories={data.categories} canManage={data.canManageCategories} />
    </AppPageShell>
  );
}
