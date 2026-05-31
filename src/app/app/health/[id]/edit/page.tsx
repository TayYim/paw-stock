import { notFound } from "next/navigation";

import { HealthEventEditForm } from "@/components/health/health-event-form";
import {
  AppPageShell,
  FlashMessage,
  ReadOnlyNotice,
  SecondaryLink,
} from "@/components/settings/app-ui";
import { getHealthEventEditPageData } from "@/server/queries/cats";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function EditHealthEventPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const [data, query] = await Promise.all([getHealthEventEditPageData(id), searchParams]);

  if (!data.event) notFound();

  return (
    <AppPageShell
      title="编辑健康事件"
      eyebrow={data.event.catName}
      description="编辑事件类型、时间、关联记录、处理方式和自定义字段。"
      actions={<SecondaryLink href={`/app/cats/${data.event.catId}`}>返回</SecondaryLink>}
    >
      <FlashMessage success={query?.success} error={query?.error} />
      {data.canUpdateHealth ? (
        <HealthEventEditForm
          event={data.event}
          items={data.items}
          movements={data.movements}
          customFields={data.customFields}
        />
      ) : (
        <ReadOnlyNotice />
      )}
    </AppPageShell>
  );
}
