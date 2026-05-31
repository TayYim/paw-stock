import { LocationSettings } from "@/components/settings/category-location-settings";
import {
  AppPageShell,
  FlashMessage,
  ReadOnlyNotice,
  SecondaryLink,
} from "@/components/settings/app-ui";
import { getLocationsSettingsData } from "@/server/queries/settings";

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function LocationsSettingsPage({ searchParams }: PageProps) {
  const [data, params] = await Promise.all([getLocationsSettingsData(), searchParams]);

  return (
    <AppPageShell
      title="存放位置"
      eyebrow="设置"
      description="按实际储物点维护位置，便于入库、查找和批次管理。"
      actions={<SecondaryLink href="/app/settings">返回</SecondaryLink>}
    >
      <FlashMessage success={params?.success} error={params?.error} />
      {!data.canManageLocations ? <ReadOnlyNotice /> : null}
      <LocationSettings locations={data.locations} canManage={data.canManageLocations} />
    </AppPageShell>
  );
}
