import { Plus } from "lucide-react";

import { CatList, CatSearchForm } from "@/components/cats/cat-list";
import {
  AppPageShell,
  FlashMessage,
  PrimaryLink,
  ReadOnlyNotice,
  SecondaryLink,
} from "@/components/settings/app-ui";
import { buildPanelSelectionHref } from "@/lib/master-detail-url";
import { getCatsPageData } from "@/server/queries/cats";

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function CatsPage({ searchParams }: PageProps) {
  const params = searchParams ? await searchParams : {};
  const { cats, filters, canCreate } = await getCatsPageData(params);
  const selectedCatId = firstParam(params.catId);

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
      <div className="lg:hidden">
        <CatSearchForm filters={filters} resultCount={cats.length} />
        <CatList cats={cats} hasSearch={Boolean(filters.q)} />
      </div>

      <section
        data-paw-master-detail="cats"
        className="hidden h-[calc(100dvh-9rem)] min-h-[620px] overflow-hidden rounded-[24px] border border-[var(--paw-border)] bg-white shadow-[var(--paw-card-shadow)] lg:flex"
      >
        <div
          data-paw-master="cats"
          className="w-[408px] shrink-0 overflow-y-auto border-r border-[#F1DECB] bg-[var(--paw-canvas)] p-4"
        >
          <div className="space-y-4">
            <CatSearchForm filters={filters} resultCount={cats.length} />
            <CatList
              cats={cats}
              hasSearch={Boolean(filters.q)}
              panelHrefForCat={(cat) =>
                buildPanelSelectionHref({
                  basePath: "/app/cats",
                  selectionKey: "catId",
                  selectionId: cat.id,
                  params,
                  preserveKeys: ["q"],
                })
              }
            />
          </div>
        </div>
        <aside data-paw-detail-panel="cats" className="min-w-0 flex-1 overflow-y-auto bg-white p-6">
          <CatPanelDetail selectedCatId={selectedCatId} cats={cats} />
        </aside>
      </section>
    </AppPageShell>
  );
}

function firstParam(value: string | string[] | undefined) {
  if (Array.isArray(value)) return value[0];
  return value;
}

function CatPanelDetail({
  selectedCatId,
  cats,
}: {
  selectedCatId?: string;
  cats: Awaited<ReturnType<typeof getCatsPageData>>["cats"];
}) {
  const selected = selectedCatId ? cats.find((cat) => cat.id === selectedCatId) : undefined;

  if (!selected) {
    return (
      <div data-paw-detail-empty="cats" className="grid h-full place-items-center text-center">
        <div className="max-w-xs">
          <p className="text-sm font-bold text-[var(--paw-faint)]">选择猫咪</p>
          <h2 className="paw-rounded mt-2 text-2xl font-black text-[var(--paw-ink)]">查看猫咪档案</h2>
          <p className="mt-2 text-sm leading-6 text-[var(--paw-muted)]">
            从左侧猫咪列表选择一只猫，档案摘要会显示在这里。
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-xs font-bold text-[var(--paw-faint)]">猫咪详情</p>
      <h2 className="paw-rounded text-3xl font-black text-[var(--paw-ink)]">{selected.name}</h2>
      <p className="text-sm leading-6 text-[var(--paw-muted)]">
        {selected.currentStatus || "暂无状态备注"}
      </p>
      <div className="paw-card grid grid-cols-2 gap-3 p-4">
        <div>
          <p className="text-xs font-bold text-[var(--paw-faint)]">性别</p>
          <p className="mt-2 font-bold text-[var(--paw-ink)]">{catSexLabel(selected.sex)}</p>
        </div>
        <div>
          <p className="text-xs font-bold text-[var(--paw-faint)]">体重</p>
          <p className="mt-2 font-bold text-[var(--paw-ink)]">{selected.weightKg ? `${selected.weightKg} kg` : "未填写"}</p>
        </div>
      </div>
      <SecondaryLink href={`/app/cats/${selected.id}`}>打开完整档案</SecondaryLink>
    </div>
  );
}

function catSexLabel(sex: string | null | undefined) {
  if (sex === "male") return "男孩";
  if (sex === "female") return "女孩";
  return "未填写";
}
