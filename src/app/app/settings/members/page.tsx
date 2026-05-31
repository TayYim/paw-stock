import { MembersSettings } from "@/components/settings/members-settings";
import {
  AppPageShell,
  FlashMessage,
  ReadOnlyNotice,
  SecondaryLink,
} from "@/components/settings/app-ui";
import { getMembersSettingsData } from "@/server/queries/settings";

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function MembersSettingsPage({ searchParams }: PageProps) {
  const [data, params] = await Promise.all([getMembersSettingsData(), searchParams]);

  return (
    <AppPageShell
      title="成员"
      eyebrow="设置"
      description="查看家庭成员角色。只在有权限时显示角色修改和移除操作。"
      actions={<SecondaryLink href="/app/settings">返回</SecondaryLink>}
    >
      <FlashMessage success={params?.success} error={params?.error} />
      {!data.canManageMembers ? <ReadOnlyNotice /> : null}
      <MembersSettings
        members={data.members}
        currentUserId={data.context.user.id}
        canManage={data.canManageMembers}
        canRemoveOwner={data.canRemoveOwner}
      />
    </AppPageShell>
  );
}
