import {
  NotificationList,
  NotificationToolbar,
} from "@/components/notifications/notification-list";
import { AppPageShell, FlashMessage, ReadOnlyNotice } from "@/components/settings/app-ui";
import { getNotificationsPageData } from "@/server/queries/settings";

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function NotificationsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const data = await getNotificationsPageData(params);
  const unreadCount = data.notificationCounts.unread;

  return (
    <AppPageShell
      title="通知"
      eyebrow="提醒中心"
      description={`未读 ${unreadCount} 条，当前显示 ${data.notifications.length} 条。低库存、临期、过期和健康提醒会在这里显示。`}
    >
      <FlashMessage success={params?.success} error={params?.error} />
      {!data.canReadNotifications ? <ReadOnlyNotice /> : null}
      <NotificationToolbar
        canRead={data.canReadNotifications}
        unreadCount={unreadCount}
        counts={data.notificationCounts}
        activeFilter={data.filter}
      />
      <NotificationList
        notifications={data.notifications}
        canRead={data.canReadNotifications}
        activeFilter={data.filter}
      />
    </AppPageShell>
  );
}
