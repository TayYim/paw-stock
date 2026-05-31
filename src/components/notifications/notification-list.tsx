import Link from "next/link";

import {
  Card,
  EmptyState,
  Pill,
  SubmitButton,
  formatDateTime,
} from "@/components/settings/app-ui";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/server/actions/notifications";
import type { NotificationFilter, NotificationRelatedTarget } from "@/server/queries/settings";

const notificationTypeLabels = {
  low_stock: "低库存",
  expiring: "临期",
  expired: "已过期",
  health: "健康",
  system: "系统",
} as const;

const notificationTypeTones = {
  low_stock: "orange",
  expiring: "amber",
  expired: "red",
  health: "blue",
  system: "slate",
} as const;

const relatedEntityTypeLabels: Record<string, string> = {
  item: "物品",
  stock_lot: "库存批次",
  cat: "猫咪",
  health_event: "健康记录",
};

const filterLabels: Record<NotificationFilter, string> = {
  all: "全部",
  unread: "未读",
  read: "已读",
};

const emptyStateCopy: Record<NotificationFilter, { title: string; body: string }> = {
  all: {
    title: "暂无通知",
    body: "低库存、临期、健康和系统提醒会集中显示在这里。",
  },
  unread: {
    title: "暂无未读通知",
    body: "所有通知都已经处理完了。",
  },
  read: {
    title: "暂无已读通知",
    body: "标记为已读的通知会显示在这里。",
  },
};

type NotificationRecord = {
  id: string;
  type: keyof typeof notificationTypeLabels;
  title: string;
  body: string;
  relatedEntityType: string | null;
  relatedEntityId: string | null;
  relatedTarget: NotificationRelatedTarget | null;
  readAt: Date | null;
  createdAt: Date;
};

type NotificationCounts = Record<NotificationFilter, number>;

export function NotificationToolbar({
  canRead,
  unreadCount,
  counts,
  activeFilter,
}: {
  canRead: boolean;
  unreadCount: number;
  counts: NotificationCounts;
  activeFilter: NotificationFilter;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <nav
        aria-label="通知筛选"
        className="grid grid-cols-3 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1"
      >
        {(["all", "unread", "read"] as const).map((filter) => (
          <Link
            key={filter}
            href={notificationFilterHref(filter)}
            aria-current={activeFilter === filter ? "page" : undefined}
            className={`inline-flex min-h-10 items-center justify-center rounded-md px-3 text-sm font-semibold transition ${
              activeFilter === filter
                ? "bg-white text-slate-950 shadow-sm"
                : "text-slate-600 hover:bg-white/70 hover:text-slate-950"
            }`}
          >
            {filterLabels[filter]} {counts[filter]}
          </Link>
        ))}
      </nav>
      {canRead && unreadCount > 0 ? (
        <form action={markAllNotificationsReadAction} className="sm:w-40">
          <input type="hidden" name="filter" value={activeFilter} />
          <SubmitButton tone="secondary">全部标记为已读</SubmitButton>
        </form>
      ) : null}
    </div>
  );
}

export function NotificationList({
  notifications,
  canRead,
  activeFilter,
}: {
  notifications: NotificationRecord[];
  canRead: boolean;
  activeFilter: NotificationFilter;
}) {
  if (notifications.length === 0) {
    const copy = emptyStateCopy[activeFilter];
    return <EmptyState title={copy.title} body={copy.body} />;
  }

  return (
    <div className="grid gap-3">
      {notifications.map((notification) => (
        <Card key={notification.id} className={notification.readAt ? "opacity-75" : ""}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-bold text-slate-950">{notification.title}</h2>
              <p className="mt-1 text-sm text-slate-500">{formatDateTime(notification.createdAt)}</p>
            </div>
            <Pill tone={notificationTypeTones[notification.type]}>
              {notificationTypeLabels[notification.type]}
            </Pill>
          </div>
          <p className="mt-3 text-sm leading-6 text-slate-600">{notification.body}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Pill tone={notification.readAt ? "green" : "orange"}>
              {notification.readAt ? "已读" : "未读"}
            </Pill>
            {notification.relatedEntityType ? (
              <Pill>{relatedEntityLabel(notification.relatedEntityType)}</Pill>
            ) : null}
          </div>
          {notification.relatedTarget || (canRead && !notification.readAt) ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {notification.relatedTarget ? (
                <Link
                  href={notification.relatedTarget.href}
                  className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 sm:flex-none"
                >
                  {notification.relatedTarget.label}
                </Link>
              ) : null}
              {canRead && !notification.readAt ? (
                <form action={markNotificationReadAction} className="min-w-36 flex-1 sm:flex-none">
                  <input type="hidden" name="notificationId" value={notification.id} />
                  <input type="hidden" name="filter" value={activeFilter} />
                  <SubmitButton tone="secondary">标记为已读</SubmitButton>
                </form>
              ) : null}
            </div>
          ) : null}
        </Card>
      ))}
    </div>
  );
}

function notificationFilterHref(filter: NotificationFilter) {
  return filter === "all" ? "/app/notifications" : `/app/notifications?filter=${filter}`;
}

function relatedEntityLabel(entityType: string) {
  return relatedEntityTypeLabels[entityType] ?? entityType;
}
