import { CustomFieldsSettings } from "@/components/settings/custom-fields-settings";
import {
  AppPageShell,
  FlashMessage,
  ReadOnlyNotice,
  SecondaryLink,
} from "@/components/settings/app-ui";
import { getCustomFieldsSettingsData } from "@/server/queries/settings";

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function CustomFieldsSettingsPage({ searchParams }: PageProps) {
  const [data, params] = await Promise.all([getCustomFieldsSettingsData(), searchParams]);

  return (
    <AppPageShell
      title="自定义字段"
      eyebrow="设置"
      description="为猫咪、物品、批次和健康事件增加家庭专属记录项。"
      actions={<SecondaryLink href="/app/settings">返回</SecondaryLink>}
    >
      <FlashMessage success={params?.success} error={params?.error} />
      {!data.canManageCustomFields ? <ReadOnlyNotice /> : null}
      <CustomFieldsSettings customFields={data.customFields} canManage={data.canManageCustomFields} />
    </AppPageShell>
  );
}
