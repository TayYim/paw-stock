import { notFound } from "next/navigation";

import { CatDetail } from "@/components/cats/cat-detail";
import {
  AppPageShell,
  FlashMessage,
  SecondaryLink,
} from "@/components/settings/app-ui";
import { getCatDetailPageData } from "@/server/queries/cats";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function CatDetailPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const [data, query] = await Promise.all([getCatDetailPageData(id), searchParams]);

  if (!data.cat) notFound();

  return (
    <AppPageShell
      title={data.cat.name}
      eyebrow="猫咪详情"
      description="档案、偏好和健康事件会保留在同一个时间线里。"
      actions={<SecondaryLink href="/app/cats">返回</SecondaryLink>}
    >
      <FlashMessage success={query?.success} error={query?.error} />
      <CatDetail
        cat={data.cat}
        preferences={data.preferences}
        healthEvents={data.healthEvents}
        movements={data.movements}
        customFields={data.customFields}
        healthCustomFields={data.healthCustomFields}
        canUpdate={data.canUpdate}
        canDelete={data.canDelete}
        canManagePreferences={data.canManagePreferences}
        canManageHealth={data.canManageHealth}
        canCreateHealth={data.canCreateHealth}
      />
    </AppPageShell>
  );
}
