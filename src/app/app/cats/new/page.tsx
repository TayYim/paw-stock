import { createCatAction } from "@/server/actions/cats";
import { CatForm } from "@/components/cats/cat-form";
import {
  AppPageShell,
  FlashMessage,
  ReadOnlyNotice,
  SecondaryLink,
} from "@/components/settings/app-ui";
import { getCatFormPageData } from "@/server/queries/cats";

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function NewCatPage({ searchParams }: PageProps) {
  const [{ customFields, canCreate }, params] = await Promise.all([
    getCatFormPageData(),
    searchParams,
  ]);

  return (
    <AppPageShell
      title="新增猫咪"
      eyebrow="猫咪档案"
      description="先记录基础信息，后续可继续补充偏好和健康事件。"
      actions={<SecondaryLink href="/app/cats">返回</SecondaryLink>}
    >
      <FlashMessage success={params?.success} error={params?.error} />
      {canCreate ? (
        <CatForm action={createCatAction} customFields={customFields} submitLabel="创建猫咪档案" />
      ) : (
        <ReadOnlyNotice />
      )}
    </AppPageShell>
  );
}
