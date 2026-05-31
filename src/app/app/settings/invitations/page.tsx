import { InvitationsSettings } from "@/components/settings/invitations-settings";
import {
  AppPageShell,
  FlashMessage,
  ReadOnlyNotice,
  SecondaryLink,
} from "@/components/settings/app-ui";
import { getInvitationsSettingsData } from "@/server/queries/settings";

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function InvitationsSettingsPage({ searchParams }: PageProps) {
  const [data, params] = await Promise.all([getInvitationsSettingsData(), searchParams]);

  return (
    <AppPageShell
      title="邀请码"
      eyebrow="设置"
      description="生成一次性邀请码，让新用户加入当前家庭空间。"
      actions={<SecondaryLink href="/app/settings">返回</SecondaryLink>}
    >
      <FlashMessage success={params?.success} error={params?.error} />
      {!data.canCreateInvitations ? <ReadOnlyNotice /> : null}
      <InvitationsSettings
        invitations={data.invitations}
        canCreate={data.canCreateInvitations}
        canCreateAdmin={data.canCreateAdminInvitations}
        now={data.now}
      />
    </AppPageShell>
  );
}
