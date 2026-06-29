import { Plus } from "lucide-react";

import { CatList, CatSearchForm } from "@/components/cats/cat-list";
import {
  AppPageShell,
  FlashMessage,
  PrimaryLink,
  ReadOnlyNotice,
} from "@/components/settings/app-ui";
import { getCatsPageData } from "@/server/queries/cats";

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function CatsPage({ searchParams }: PageProps) {
  const params = searchParams ? await searchParams : {};
  const { cats, filters, canCreate } = await getCatsPageData(params);

  return (
    <AppPageShell
      title="猫咪"
      eyebrow="Paw Stock"
      description="管理多只猫的档案、状态、偏好和健康记录。"
      width="wide"
      actions={
        canCreate ? (
          <PrimaryLink href="/app/cats/new">
            <Plus className="mr-1 h-4 w-4" aria-hidden />
            新增
          </PrimaryLink>
        ) : null
      }
    >
      <FlashMessage success={params?.success} error={params?.error} />
      {!canCreate ? <ReadOnlyNotice /> : null}
      <div className="grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start">
        <aside className="lg:sticky lg:top-24">
          <CatSearchForm filters={filters} resultCount={cats.length} />
        </aside>
        <CatList cats={cats} hasSearch={Boolean(filters.q)} />
      </div>
    </AppPageShell>
  );
}
