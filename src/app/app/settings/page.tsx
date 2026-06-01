import { notFound } from "next/navigation";

import { SettingsHome } from "@/components/settings/settings-home";
import { AppPageShell, FlashMessage } from "@/components/settings/app-ui";
import { getSettingsHomeData } from "@/server/queries/settings";

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function SettingsPage({ searchParams }: PageProps) {
  const [data, params] = await Promise.all([getSettingsHomeData(), searchParams]);
  if (!data.household) notFound();

  const links = [
    {
      href: "/app/settings/categories",
      title: "用品分类",
      body: "管理猫粮、猫砂、药品、清洁用品等分类。",
      enabled: data.canManageCategories,
    },
    {
      href: "/app/settings/locations",
      title: "存放位置",
      body: "维护柜子、房间、收纳盒等批次位置。",
      enabled: data.canManageLocations,
    },
    {
      href: "/app/settings/custom-fields",
      title: "自定义字段",
      body: "扩展猫咪、物品、批次和健康事件的记录维度。",
      enabled: data.canManageCustomFields,
    },
    {
      href: "/app/settings/members",
      title: "成员",
      body: "查看家庭成员并调整角色权限。",
      enabled: data.canManageMembers,
    },
    {
      href: "/app/settings/invitations",
      title: "邀请码",
      body: "为新成员生成一次性邀请码。",
      enabled: data.canCreateInvitations,
    },
    {
      href: "/app/settings/export",
      title: "数据导出",
      body: "导出当前家庭的核心数据。",
      enabled: data.canExport,
    },
  ];

  return (
    <AppPageShell title="设置" eyebrow="家庭空间" description="维护家庭、权限和基础配置。">
      <FlashMessage success={params?.success} error={params?.error} />
      <SettingsHome
        household={data.household}
        availableHouseholds={data.context.availableHouseholds}
        role={data.context.role}
        canUpdateSettings={data.canUpdateSettings}
        canArchiveHousehold={data.canArchiveHousehold}
        currentUser={{
          name: data.context.user.name,
          email: data.context.user.email,
        }}
        links={links}
      />
    </AppPageShell>
  );
}
