import Link from "next/link";
import { Search } from "lucide-react";

import {
  Card,
  EmptyState,
  Pill,
  formatDate,
  formatDateTime,
} from "@/components/settings/app-ui";
import {
  healthEventLabels,
  severityLabels,
  severityTones,
  sexLabels,
  statusLabels,
  statusTones,
} from "@/components/cats/labels";
import { getUploadUrl } from "@/app/api/upload/helpers";
import type { CatListFilters, CatListItem } from "@/server/queries/cats";
import { ResponsiveDetailLink } from "@/components/layout/responsive-detail-link";

export function CatSearchForm({
  filters,
  resultCount,
}: {
  filters: CatListFilters;
  resultCount: number;
}) {
  const hasSearch = Boolean(filters.q);

  return (
    <form action="/app/cats" className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
      <label className="grid gap-1.5">
        <span className="text-xs font-semibold text-slate-500">搜索猫咪</span>
        <span className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            name="q"
            defaultValue={filters.q}
            placeholder="名字、病史、备注、健康记录"
            className="min-h-11 w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-base text-slate-950 outline-none focus:border-slate-400 focus:bg-white"
          />
        </span>
      </label>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="submit"
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-slate-950 px-3 text-sm font-semibold text-white transition hover:bg-slate-800"
        >
          搜索
        </button>
        <Link
          href="/app/cats"
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
        >
          清除
        </Link>
      </div>
      <p className="mt-2 text-xs font-medium text-slate-500">
        {hasSearch ? `找到 ${resultCount} 只` : `共 ${resultCount} 只`}
      </p>
    </form>
  );
}

export function CatList({
  cats,
  hasSearch = false,
  panelHrefForCat,
}: {
  cats: CatListItem[];
  hasSearch?: boolean;
  panelHrefForCat?: (cat: CatListItem) => string;
}) {
  if (cats.length === 0) {
    return hasSearch ? (
      <EmptyState title="没有匹配猫咪" body="换一个名字、病史关键词或健康记录关键词再试。" />
    ) : (
      <EmptyState title="还没有猫咪档案" body="先添加猫咪，再记录偏好、健康事件和消耗关联。" />
    );
  }

  return (
    <div className={panelHrefForCat ? "grid gap-3" : "grid gap-3 md:grid-cols-2 xl:grid-cols-3"}>
      {cats.map((cat) => (
        <CatListLink key={cat.id} cat={cat} panelHref={panelHrefForCat?.(cat)}>
          <Card className="flex h-full flex-col transition hover:border-slate-300 hover:bg-slate-50">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <PhotoThumb path={cat.photoPath} name={cat.name} />
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-bold text-slate-950">{cat.name}</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {sexLabels[cat.sex ?? "unknown"]} · {cat.neutered ? "已绝育" : "未标记绝育"} ·{" "}
                    {cat.weightKg ? `${cat.weightKg} kg` : "体重未填"}
                  </p>
                </div>
              </div>
              <span className="shrink-0">
                <Pill tone={statusTones[cat.currentStatus ?? "normal"]}>
                  {statusLabels[cat.currentStatus ?? "normal"]}
                </Pill>
              </span>
            </div>
            <div className="mt-4 grid flex-1 content-start gap-2 text-sm leading-6 text-slate-600">
              <p>生日：{formatDate(cat.birthDate)}</p>
              {cat.medicalSummary ? <p className="line-clamp-2">病史：{cat.medicalSummary}</p> : null}
              {cat.notes ? <p className="line-clamp-2">备注：{cat.notes}</p> : null}
            </div>
            <LatestHealthSummary event={cat.latestHealthEvent} />
          </Card>
        </CatListLink>
      ))}
    </div>
  );
}

function CatListLink({
  cat,
  panelHref,
  children,
}: {
  cat: CatListItem;
  panelHref?: string;
  children: React.ReactNode;
}) {
  if (panelHref) {
    return (
      <ResponsiveDetailLink href={`/app/cats/${cat.id}`} panelHref={panelHref} className="block h-full rounded-lg">
        {children}
      </ResponsiveDetailLink>
    );
  }

  return (
    <Link href={`/app/cats/${cat.id}`} className="block h-full rounded-lg">
      {children}
    </Link>
  );
}

function LatestHealthSummary({ event }: { event: CatListItem["latestHealthEvent"] }) {
  if (!event) {
    return <p className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-500">最近健康：暂无记录</p>;
  }

  return (
    <div className="mt-4 rounded-lg bg-slate-50 p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-500">最近健康</p>
          <p className="mt-1 text-sm font-semibold text-slate-950">
            {healthEventLabel(event.eventType)} · {formatDateTime(event.occurredAt)}
          </p>
        </div>
        {event.severity ? (
          <span className="shrink-0">
            <Pill tone={severityTone(event.severity)}>{severityLabel(event.severity)}</Pill>
          </span>
        ) : null}
      </div>
      <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600">{event.title}</p>
    </div>
  );
}

function PhotoThumb({ path, name }: { path: string | null; name: string }) {
  const src = getUploadUrl(path);
  if (!src) {
    return (
      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-lg font-bold text-slate-500">
        {name.slice(0, 1) || "P"}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={`${name} 照片`} className="h-14 w-14 shrink-0 rounded-2xl object-cover" />
  );
}

function healthEventLabel(value: string) {
  return healthEventLabels[value as keyof typeof healthEventLabels] ?? value;
}

function severityLabel(value: string) {
  return severityLabels[value as keyof typeof severityLabels] ?? value;
}

function severityTone(value: "low" | "medium" | "high") {
  return severityTones[value];
}
