import { notFound } from "next/navigation";

import { updateCatAction } from "@/server/actions/cats";
import { CatForm } from "@/components/cats/cat-form";
import {
  AppPageShell,
  FlashMessage,
  ReadOnlyNotice,
  SecondaryLink,
} from "@/components/settings/app-ui";
import { getCatFormPageData } from "@/server/queries/cats";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function EditCatPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const [data, query] = await Promise.all([getCatFormPageData(id), searchParams]);

  if (!data.cat) notFound();

  return (
    <AppPageShell
      title="编辑猫咪"
      eyebrow={data.cat.name}
      description="更新基础信息不会影响历史偏好、健康事件或库存流水。"
      actions={<SecondaryLink href={`/app/cats/${data.cat.id}`}>返回</SecondaryLink>}
    >
      <FlashMessage success={query?.success} error={query?.error} />
      {data.canUpdate ? (
        <CatForm
          action={updateCatAction}
          cat={data.cat}
          customFields={data.customFields}
          submitLabel="保存档案"
        />
      ) : (
        <ReadOnlyNotice />
      )}
    </AppPageShell>
  );
}
