import { ExportSettings } from "@/components/settings/export-settings";
import {
  AppPageShell,
  FlashMessage,
  SecondaryLink,
} from "@/components/settings/app-ui";
import { getExportSettingsData } from "@/server/queries/settings";

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ExportSettingsPage({ searchParams }: PageProps) {
  const [data, params] = await Promise.all([getExportSettingsData(), searchParams]);

  return (
    <AppPageShell
      title="数据导出"
      eyebrow="设置"
      description="按当前登录用户所属家庭导出核心数据。"
      actions={<SecondaryLink href="/app/settings">返回</SecondaryLink>}
    >
      <FlashMessage success={params?.success} error={params?.error} />
      <ExportSettings canExport={data.canExport} />
    </AppPageShell>
  );
}
