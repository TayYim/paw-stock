import { Card, Pill, PrimaryLink, ReadOnlyNotice } from "@/components/settings/app-ui";

const exportTables = [
  ["cats", "猫咪"],
  ["items", "物品"],
  ["stock_lots", "库存批次"],
  ["stock_movements", "库存流水"],
  ["cat_item_preferences", "偏好记录"],
  ["health_events", "健康事件"],
] as const;

export function ExportSettings({ canExport }: { canExport: boolean }) {
  if (!canExport) {
    return <ReadOnlyNotice />;
  }

  return (
    <div className="grid gap-4">
      <Card>
        <h2 className="text-lg font-bold text-slate-950">完整导出</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          导出接口会在服务端按当前家庭过滤数据，不接受客户端传入 household_id。
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <PrimaryLink href="/api/export?format=json">JSON</PrimaryLink>
          <PrimaryLink href="/api/export?format=csv">CSV</PrimaryLink>
        </div>
      </Card>
      <section className="grid gap-3">
        {exportTables.map(([table, label]) => (
          <Card key={table}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-slate-950">{label}</h2>
                <p className="mt-1 text-sm text-slate-500">{table}</p>
              </div>
              <div className="flex gap-2">
                <a className="text-sm font-semibold text-slate-800" href={`/api/export?format=json&table=${table}`}>
                  JSON
                </a>
                <a className="text-sm font-semibold text-slate-800" href={`/api/export?format=csv&table=${table}`}>
                  CSV
                </a>
              </div>
            </div>
          </Card>
        ))}
      </section>
      <Card className="bg-slate-950 text-white">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-bold">权限说明</h2>
            <p className="mt-1 text-sm leading-6 text-slate-300">只有 owner 和管理员可以导出家庭数据。</p>
          </div>
          <Pill tone="blue">服务端校验</Pill>
        </div>
      </Card>
    </div>
  );
}
