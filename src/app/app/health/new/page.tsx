import { EmptyState, AppPageShell, FlashMessage, ReadOnlyNotice, SecondaryLink } from "@/components/settings/app-ui";
import { HealthEventCreateForm } from "@/components/health/health-event-form";
import { healthEventLabels } from "@/components/cats/labels";
import { getHealthEventCreatePageData } from "@/server/queries/cats";

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function NewHealthEventPage({ searchParams }: PageProps) {
  const [data, params] = await Promise.all([getHealthEventCreatePageData(), searchParams]);
  const defaultCatId = first(params?.catId);
  const defaultEventType = healthEventType(first(params?.eventType));
  const defaultTitle = first(params?.title);

  return (
    <AppPageShell
      title="记录健康事件"
      eyebrow="健康"
      description="记录呕吐、软便、用药、就医、食欲变化等事件，并可关联物品或消耗记录。"
      actions={<SecondaryLink href="/app/cats">猫咪</SecondaryLink>}
    >
      <FlashMessage success={params?.success} error={params?.error} />
      {!data.canCreateHealth ? (
        <ReadOnlyNotice />
      ) : data.cats.length === 0 ? (
        <EmptyState title="还没有猫咪" body="请先创建猫咪档案，再记录健康事件。" />
      ) : (
        <HealthEventCreateForm
          cats={data.cats}
          items={data.items}
          movements={data.movements}
          customFields={data.customFields}
          defaultCatId={defaultCatId}
          defaultEventType={defaultEventType}
          defaultTitle={defaultTitle}
        />
      )}
    </AppPageShell>
  );
}

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function healthEventType(value: string | undefined) {
  if (value && value in healthEventLabels) return value as keyof typeof healthEventLabels;
  return undefined;
}
